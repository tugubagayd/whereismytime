package com.whereismytime.service;

import com.whereismytime.TestDataFactory;
import com.whereismytime.dto.DashboardResponse;
import com.whereismytime.entity.Activity;
import com.whereismytime.entity.Category;
import com.whereismytime.entity.Productivity;
import com.whereismytime.entity.User;
import com.whereismytime.mapper.ActivityMapper;
import com.whereismytime.mapper.CategoryMapper;
import com.whereismytime.repository.ActivityRepository;
import com.whereismytime.repository.CategoryRepository;
import com.whereismytime.repository.projection.DayCategoryTotal;
import com.whereismytime.dto.PlanVsActualResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DashboardServiceTest {

    // Wednesday 2026-03-11 23:30 UTC = Thursday 2026-03-12 02:30 in Istanbul.
    private static final Instant NOW = Instant.parse("2026-03-11T23:30:00Z");
    private static final LocalDate THURSDAY = LocalDate.of(2026, 3, 12);

    @Mock
    private ActivityRepository activityRepository;
    @Mock
    private CategoryRepository categoryRepository;
    @Mock
    private UserService userService;
    @Mock
    private PlanAnalysisService planAnalysisService;
    @Mock
    private FocusService focusService;

    private DashboardService service;
    private Category study;
    private Category social;
    private User user;

    @BeforeEach
    void setUp() {
        user = TestDataFactory.user(1L, "Europe/Istanbul");
        user.setDailyGoalMinutes(120);
        study = TestDataFactory.category(1L, user, "Study", Productivity.PRODUCTIVE);
        social = TestDataFactory.category(2L, user, "Social Media", Productivity.DISTRACTING);
        Clock clock = Clock.fixed(NOW, ZoneOffset.UTC);
        var aggregation = new TimeAggregationService(activityRepository, categoryRepository, clock);
        service = new DashboardService(activityRepository, aggregation, planAnalysisService, userService,
                new ActivityMapper(new CategoryMapper()), focusService);
        org.mockito.Mockito.lenient().when(planAnalysisService.analyse(eq(1L), any(), any())).thenReturn(
                new PlanVsActualResponse(THURSDAY, THURSDAY, THURSDAY,
                        new PlanVsActualResponse.Summary(0, 0, 0, null, 0, 0, 0, 0, 0, null, 0),
                        List.of(), List.of(), List.of(), List.of()));
        when(userService.requireUser(1L)).thenReturn(user);
        when(categoryRepository.findByUserIdOrderByArchivedAscNameAsc(1L)).thenReturn(List.of(study, social));
    }

    @Test
    void usesUserTimezoneIsoWeeksAndCountsEmptyDays() {
        LocalDate monday = LocalDate.of(2026, 3, 9);
        when(activityRepository.sumByDayAndCategory(eq(1L), any(), any())).thenReturn(List.of(
                new DayCategoryTotal(monday, 1L, 3600L),
                new DayCategoryTotal(THURSDAY, 1L, 1800L),
                new DayCategoryTotal(THURSDAY, 2L, 1800L),
                new DayCategoryTotal(monday.minusWeeks(1), 1L, 7200L),          // previous Monday
                new DayCategoryTotal(monday.minusWeeks(1).plusDays(5), 1L, 9000L))); // previous Saturday
        when(activityRepository.findFirstByUserIdAndEndTimeIsNull(1L)).thenReturn(Optional.empty());

        DashboardResponse r = service.summary(1L, null);

        assertThat(r.date()).isEqualTo(THURSDAY);
        assertThat(r.totalTrackedSeconds()).isEqualTo(3600);
        assertThat(r.productiveSeconds()).isEqualTo(1800);
        assertThat(r.goalCompletionPercent()).isEqualTo(25.0);
        assertThat(r.categoryBreakdown()).hasSize(2);
        assertThat(r.last7Days()).hasSize(7).allSatisfy(d -> assertThat(d.seconds()).isGreaterThanOrEqualTo(0));
        assertThat(r.week().weekStart()).isEqualTo(monday);
        assertThat(r.week().weekEnd()).isEqualTo(LocalDate.of(2026, 3, 15));
        assertThat(r.week().daysElapsed()).isEqualTo(4);
        assertThat(r.week().activeDays()).isEqualTo(2);
        assertThat(r.week().totalSeconds()).isEqualTo(7200);
        assertThat(r.week().dailyAverageSeconds()).isEqualTo(1800); // 7200 / 4 elapsed days, not / 2 active days
        assertThat(r.week().previousWeekTotalSeconds()).isEqualTo(16200);
        assertThat(r.week().previousWeekToDateSeconds()).isEqualTo(7200); // Saturday not elapsed yet
    }

    @Test
    void addsRunningTimerLive() {
        Activity running = new Activity();
        running.setUser(user);
        running.setCategory(study);
        running.setName("Reading");
        running.applyInterval(NOW.minusSeconds(600), null);
        when(activityRepository.sumByDayAndCategory(eq(1L), any(), any())).thenReturn(List.of());
        when(activityRepository.findFirstByUserIdAndEndTimeIsNull(1L)).thenReturn(Optional.of(running));

        DashboardResponse r = service.summary(1L, null);

        assertThat(r.totalTrackedSeconds()).isEqualTo(600);
        assertThat(r.topCategory().name()).isEqualTo("Study");
        assertThat(r.runningTimer()).isNotNull();
    }

    @Test
    void emptyDayHasNoTopCategory() {
        when(activityRepository.sumByDayAndCategory(eq(1L), any(), any())).thenReturn(List.of());
        when(activityRepository.findFirstByUserIdAndEndTimeIsNull(1L)).thenReturn(Optional.empty());

        DashboardResponse r = service.summary(1L, LocalDate.of(2026, 1, 1));

        assertThat(r.totalTrackedSeconds()).isZero();
        assertThat(r.topCategory()).isNull();
        assertThat(r.week().daysElapsed()).isEqualTo(7);
        assertThat(r.goalCompletionPercent()).isZero();
    }
}
