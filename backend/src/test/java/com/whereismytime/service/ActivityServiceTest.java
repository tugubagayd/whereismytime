package com.whereismytime.service;

import com.whereismytime.TestDataFactory;
import com.whereismytime.dto.ActivityRequest;
import com.whereismytime.dto.ActivityResponse;
import com.whereismytime.dto.TimerStartRequest;
import com.whereismytime.entity.Activity;
import com.whereismytime.entity.Category;
import com.whereismytime.entity.Productivity;
import com.whereismytime.entity.User;
import com.whereismytime.exception.BadRequestException;
import com.whereismytime.exception.ConflictException;
import com.whereismytime.exception.ResourceNotFoundException;
import com.whereismytime.mapper.ActivityMapper;
import com.whereismytime.mapper.CategoryMapper;
import com.whereismytime.repository.ActivityRepository;
import com.whereismytime.repository.PlannedTaskRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ActivityServiceTest {

    private static final Instant NOW = Instant.parse("2026-03-10T12:00:00Z");

    @Mock
    private ActivityRepository activityRepository;
    @Mock
    private CategoryService categoryService;
    @Mock
    private UserService userService;
    @Mock
    private PlannedTaskRepository taskRepository;

    private ActivityService service;
    private User user;
    private Category work;

    @BeforeEach
    void setUp() {
        service = new ActivityService(activityRepository, categoryService, userService,
                new ActivityMapper(new CategoryMapper()), Clock.fixed(NOW, ZoneOffset.UTC), taskRepository);
        user = TestDataFactory.user(1L, "Europe/Istanbul");
        work = TestDataFactory.category(10L, user, "Work", Productivity.PRODUCTIVE);
    }

    private ActivityRequest request(String start, String end) {
        return new ActivityRequest("Report", 10L, null, Instant.parse(start), end == null ? null : Instant.parse(end), null);
    }

    @Test
    void createComputesDurationAndLocalDate() {
        when(userService.requireUser(1L)).thenReturn(user);
        when(categoryService.requireUsable(1L, 10L)).thenReturn(work);
        when(activityRepository.save(any(Activity.class))).thenAnswer(inv -> inv.getArgument(0));

        // 22:30 UTC on the 9th is 01:30 on the 10th in Istanbul (UTC+3).
        ActivityResponse response = service.create(1L, request("2026-03-09T22:30:00Z", "2026-03-10T00:15:30Z"));

        assertThat(response.durationSeconds()).isEqualTo(105 * 60 + 30);
        assertThat(response.activityDate()).isEqualTo(LocalDate.of(2026, 3, 10));
        assertThat(response.running()).isFalse();
    }

    @Test
    void createRejectsEndBeforeStart() {
        when(userService.requireUser(1L)).thenReturn(user);
        when(categoryService.requireUsable(1L, 10L)).thenReturn(work);

        assertThatThrownBy(() -> service.create(1L, request("2026-03-10T10:00:00Z", "2026-03-10T09:00:00Z")))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("after start");
    }

    @Test
    void createRejectsEqualStartAndEnd() {
        when(userService.requireUser(1L)).thenReturn(user);
        when(categoryService.requireUsable(1L, 10L)).thenReturn(work);

        assertThatThrownBy(() -> service.create(1L, request("2026-03-10T10:00:00Z", "2026-03-10T10:00:00Z")))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void createRejectsMoreThan24Hours() {
        when(userService.requireUser(1L)).thenReturn(user);
        when(categoryService.requireUsable(1L, 10L)).thenReturn(work);

        assertThatThrownBy(() -> service.create(1L, request("2026-03-08T10:00:00Z", "2026-03-09T10:00:01Z")))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("24 hours");
    }

    @Test
    void createRejectsFutureEnd() {
        when(userService.requireUser(1L)).thenReturn(user);
        when(categoryService.requireUsable(1L, 10L)).thenReturn(work);

        assertThatThrownBy(() -> service.create(1L, request("2026-03-10T11:00:00Z", "2026-03-10T12:05:00Z")))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("future");
    }

    @Test
    void createRejectsMissingEndTime() {
        assertThatThrownBy(() -> service.create(1L, request("2026-03-10T11:00:00Z", null)))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void createRejectsOverlap() {
        when(userService.requireUser(1L)).thenReturn(user);
        when(categoryService.requireUsable(1L, 10L)).thenReturn(work);
        when(activityRepository.existsOverlap(eq(1L), anyLong(), any(), any())).thenReturn(true);

        assertThatThrownBy(() -> service.create(1L, request("2026-03-10T09:00:00Z", "2026-03-10T10:00:00Z")))
                .isInstanceOf(ConflictException.class);
        verify(activityRepository, never()).save(any());
    }

    @Test
    void startTimerFailsWhenAnotherTimerIsRunning() {
        Activity running = new Activity();
        when(activityRepository.findFirstByUserIdAndEndTimeIsNull(1L)).thenReturn(Optional.of(running));

        assertThatThrownBy(() -> service.startTimer(1L, new TimerStartRequest("Coding", 10L, null, null)))
                .isInstanceOf(ConflictException.class)
                .hasMessageContaining("already running");
    }

    @Test
    void startTimerCreatesRunningActivity() {
        when(activityRepository.findFirstByUserIdAndEndTimeIsNull(1L)).thenReturn(Optional.empty());
        when(userService.requireUser(1L)).thenReturn(user);
        when(categoryService.requireUsable(1L, 10L)).thenReturn(work);
        when(activityRepository.saveAndFlush(any(Activity.class))).thenAnswer(inv -> inv.getArgument(0));

        ActivityResponse response = service.startTimer(1L, new TimerStartRequest("Coding", 10L, "", null));

        assertThat(response.running()).isTrue();
        assertThat(response.startTime()).isEqualTo(NOW);
        assertThat(response.durationSeconds()).isNull();
        assertThat(response.description()).isNull();
    }

    @Test
    void stopTimerCalculatesDuration() {
        Activity running = new Activity();
        running.setUser(user);
        running.setCategory(work);
        running.setName("Coding");
        running.applyInterval(NOW.minusSeconds(3725), null);
        when(activityRepository.findFirstByUserIdAndEndTimeIsNull(1L)).thenReturn(Optional.of(running));

        ActivityResponse response = service.stopTimer(1L);

        assertThat(response.running()).isFalse();
        assertThat(response.endTime()).isEqualTo(NOW);
        assertThat(response.durationSeconds()).isEqualTo(3725);
    }

    @Test
    void stopTimerWithoutRunningTimerIsConflict() {
        when(activityRepository.findFirstByUserIdAndEndTimeIsNull(1L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.stopTimer(1L)).isInstanceOf(ConflictException.class);
    }

    @Test
    void foreignActivityIsNotFound() {
        when(activityRepository.findByIdAndUserId(99L, 1L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.get(1L, 99L)).isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> service.delete(1L, 99L)).isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void concurrentStartRejectedByDatabaseIsReportedAsRunningTimer() {
        when(activityRepository.findFirstByUserIdAndEndTimeIsNull(1L)).thenReturn(Optional.empty());
        when(userService.requireUser(1L)).thenReturn(user);
        when(categoryService.requireUsable(1L, 10L)).thenReturn(work);
        when(activityRepository.saveAndFlush(any(Activity.class)))
                .thenThrow(new org.springframework.dao.DataIntegrityViolationException("ux_activities_single_running"));

        assertThatThrownBy(() -> service.startTimer(1L, new TimerStartRequest("Coding", 10L, null, null)))
                .isInstanceOf(ConflictException.class)
                .hasMessageContaining("already running");
    }
}
