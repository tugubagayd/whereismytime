package com.whereismytime.repository;

import com.whereismytime.entity.Activity;
import com.whereismytime.entity.Category;
import com.whereismytime.entity.Productivity;
import com.whereismytime.entity.User;
import com.whereismytime.repository.projection.DayCategoryTotal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.test.context.ActiveProfiles;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

@DataJpaTest
@ActiveProfiles("test")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
class ActivityRepositoryTest {

    @Autowired
    private ActivityRepository activityRepository;
    @Autowired
    private UserRepository userRepository;
    @Autowired
    private CategoryRepository categoryRepository;

    private User alice;
    private User bob;
    private Category work;

    @BeforeEach
    void setUp() {
        alice = userRepository.save(newUser("alice@example.com"));
        bob = userRepository.save(newUser("bob@example.com"));
        work = categoryRepository.save(new Category(alice, "Work", "#000000", Productivity.PRODUCTIVE));
    }

    private static User newUser(String email) {
        User u = new User();
        u.setEmail(email);
        u.setDisplayName(email);
        u.setPasswordHash("x");
        u.setTimezone("UTC");
        return u;
    }

    private Activity save(User owner, Category category, String start, String end) {
        Activity a = new Activity();
        a.setUser(owner);
        a.setCategory(category);
        a.setName("a");
        a.applyInterval(Instant.parse(start), end == null ? null : Instant.parse(end));
        return activityRepository.saveAndFlush(a);
    }

    @Test
    void overlapDetectionTreatsTouchingIntervalsAsValid() {
        save(alice, work, "2026-03-10T09:00:00Z", "2026-03-10T10:00:00Z");

        assertThat(activityRepository.existsOverlap(alice.getId(), -1L,
                Instant.parse("2026-03-10T10:00:00Z"), Instant.parse("2026-03-10T11:00:00Z"))).isFalse();
        assertThat(activityRepository.existsOverlap(alice.getId(), -1L,
                Instant.parse("2026-03-10T08:00:00Z"), Instant.parse("2026-03-10T09:00:00Z"))).isFalse();
        assertThat(activityRepository.existsOverlap(alice.getId(), -1L,
                Instant.parse("2026-03-10T09:59:00Z"), Instant.parse("2026-03-10T11:00:00Z"))).isTrue();
        assertThat(activityRepository.existsOverlap(alice.getId(), -1L,
                Instant.parse("2026-03-10T08:00:00Z"), Instant.parse("2026-03-10T12:00:00Z"))).isTrue();
    }

    @Test
    void overlapIgnoresOtherUsersAndTheExcludedRecord() {
        Activity own = save(alice, work, "2026-03-10T09:00:00Z", "2026-03-10T10:00:00Z");

        assertThat(activityRepository.existsOverlap(bob.getId(), -1L,
                Instant.parse("2026-03-10T09:30:00Z"), Instant.parse("2026-03-10T09:45:00Z"))).isFalse();
        assertThat(activityRepository.existsOverlap(alice.getId(), own.getId(),
                Instant.parse("2026-03-10T09:30:00Z"), Instant.parse("2026-03-10T09:45:00Z"))).isFalse();
    }

    @Test
    void runningTimerIsOpenEnded() {
        save(alice, work, "2026-03-10T09:00:00Z", null);

        assertThat(activityRepository.existsOverlap(alice.getId(), -1L,
                Instant.parse("2026-03-10T15:00:00Z"), Instant.parse("2026-03-10T16:00:00Z"))).isTrue();
        assertThat(activityRepository.findFirstByUserIdAndEndTimeIsNull(alice.getId())).isPresent();
    }

    @Test
    void sumByDayAndCategoryExcludesRunningTimersAndRespectsRange() {
        save(alice, work, "2026-03-10T09:00:00Z", "2026-03-10T10:00:00Z");
        save(alice, work, "2026-03-10T11:00:00Z", "2026-03-10T11:30:00Z");
        save(alice, work, "2026-03-11T09:00:00Z", "2026-03-11T09:15:00Z");
        save(alice, work, "2026-03-12T09:00:00Z", null);

        List<DayCategoryTotal> totals = activityRepository.sumByDayAndCategory(alice.getId(),
                LocalDate.of(2026, 3, 10), LocalDate.of(2026, 3, 12));

        assertThat(totals).extracting(DayCategoryTotal::date, DayCategoryTotal::seconds)
                .containsExactlyInAnyOrder(
                        org.assertj.core.groups.Tuple.tuple(LocalDate.of(2026, 3, 10), 5400L),
                        org.assertj.core.groups.Tuple.tuple(LocalDate.of(2026, 3, 11), 900L));
    }
}
