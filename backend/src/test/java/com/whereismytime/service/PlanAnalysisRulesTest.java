package com.whereismytime.service;

import com.whereismytime.dto.PlanVsActualResponse.ComparisonStatus;
import com.whereismytime.dto.PlanVsActualResponse.Outcome;
import com.whereismytime.entity.DailyPlan;
import com.whereismytime.entity.PlannedTask;
import com.whereismytime.entity.TaskStatus;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;

import static org.assertj.core.api.Assertions.assertThat;

class PlanAnalysisRulesTest {

    private static final LocalDate TODAY = LocalDate.of(2026, 3, 10);

    private static PlannedTask task(LocalDate date, String start, String end, TaskStatus status) {
        PlannedTask t = new PlannedTask();
        t.setPlan(new DailyPlan(null, date));
        t.setTimes(LocalTime.parse(start), LocalTime.parse(end));
        t.markStatus(status, Instant.EPOCH);
        return t;
    }

    @Test
    void onlyElapsedPartOfTodaysPlannedTasksIsDue() {
        PlannedTask t = task(TODAY, "09:00", "11:00", TaskStatus.PLANNED);
        assertThat(PlanAnalysisService.dueSeconds(t, TODAY, LocalTime.parse("08:00"))).isZero();
        assertThat(PlanAnalysisService.dueSeconds(t, TODAY, LocalTime.parse("10:00"))).isEqualTo(3600);
        assertThat(PlanAnalysisService.dueSeconds(t, TODAY, LocalTime.parse("12:00"))).isEqualTo(7200);
    }

    @Test
    void pastFutureAndFinishedTasks() {
        assertThat(PlanAnalysisService.dueSeconds(task(TODAY.minusDays(1), "09:00", "10:00", TaskStatus.PLANNED),
                TODAY, LocalTime.NOON)).isEqualTo(3600);
        assertThat(PlanAnalysisService.dueSeconds(task(TODAY.plusDays(1), "09:00", "10:00", TaskStatus.PLANNED),
                TODAY, LocalTime.NOON)).isZero();
        assertThat(PlanAnalysisService.dueSeconds(task(TODAY, "20:00", "21:00", TaskStatus.COMPLETED),
                TODAY, LocalTime.NOON)).isEqualTo(3600);
    }

    @Test
    void smallDeviationsAreOnTrack() {
        assertThat(PlanAnalysisService.status(3600, 3600, 3600 - 600)).isEqualTo(ComparisonStatus.ON_TRACK);
        assertThat(PlanAnalysisService.status(3600, 3600, 3600 + 900)).isEqualTo(ComparisonStatus.OVER_PLAN);
        assertThat(PlanAnalysisService.status(10800, 10800, 6300)).isEqualTo(ComparisonStatus.UNDER_PLAN);
        assertThat(PlanAnalysisService.status(3600, 3600, 0)).isEqualTo(ComparisonStatus.NOT_STARTED);
        assertThat(PlanAnalysisService.status(0, 0, 3600)).isEqualTo(ComparisonStatus.UNPLANNED);
        assertThat(PlanAnalysisService.status(3600, 0, 0)).isEqualTo(ComparisonStatus.UPCOMING);
    }

    @Test
    void outcomes() {
        assertThat(PlanAnalysisService.outcome(task(TODAY.minusDays(1), "09:00", "10:00", TaskStatus.PLANNED), TODAY))
                .isEqualTo(Outcome.MISSED);
        assertThat(PlanAnalysisService.outcome(task(TODAY, "09:00", "10:00", TaskStatus.PLANNED), TODAY))
                .isEqualTo(Outcome.PENDING);
        assertThat(PlanAnalysisService.outcome(task(TODAY, "09:00", "10:00", TaskStatus.SKIPPED), TODAY))
                .isEqualTo(Outcome.SKIPPED);
    }
}
