package com.whereismytime.service;

import com.whereismytime.entity.FocusSession;
import com.whereismytime.entity.FocusStatus;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class FocusSessionTest {

    private static final Instant T0 = Instant.parse("2026-03-10T09:00:00Z");

    private static FocusSession running(int plannedMinutes) {
        FocusSession s = new FocusSession();
        s.setPlannedSeconds(plannedMinutes * 60);
        s.setStartedAt(T0);
        s.setStatus(FocusStatus.RUNNING);
        return s;
    }

    @Test
    void pausedTimeIsNotFocusedTime() {
        FocusSession s = running(25);
        s.pause(T0.plusSeconds(300));
        assertThat(s.focusedAt(T0.plusSeconds(900))).isEqualTo(300); // still paused
        s.resume(T0.plusSeconds(900));
        assertThat(s.getPausedSeconds()).isEqualTo(600);
        assertThat(s.focusedAt(T0.plusSeconds(1200))).isEqualTo(600);
        assertThat(s.plannedEnd()).isEqualTo(T0.plusSeconds(1500 + 600));
    }

    @Test
    void finishingEarlyIsInterruptedAndOnTimeIsCompleted() {
        FocusSession early = running(25);
        early.finish(T0.plusSeconds(600), FocusService.COMPLETION_TOLERANCE_SECONDS);
        assertThat(early.getStatus()).isEqualTo(FocusStatus.INTERRUPTED);
        assertThat(early.getFocusedSeconds()).isEqualTo(600);

        FocusSession done = running(25);
        done.finish(T0.plusSeconds(1497), FocusService.COMPLETION_TOLERANCE_SECONDS);
        assertThat(done.getStatus()).isEqualTo(FocusStatus.COMPLETED);
    }

    @Test
    void focusedTimeNeverExceedsPlan() {
        FocusSession s = running(25);
        assertThat(s.focusedAt(T0.plusSeconds(4000))).isEqualTo(1500);
        s.finish(T0.plusSeconds(4000), 5);
        assertThat(s.getFocusedSeconds()).isEqualTo(1500);
    }

    @Test
    void finishingWhilePausedCountsThePause() {
        FocusSession s = running(25);
        s.pause(T0.plusSeconds(100));
        s.finish(T0.plusSeconds(700), 5);
        assertThat(s.getPausedSeconds()).isEqualTo(600);
        assertThat(s.getFocusedSeconds()).isEqualTo(100);
    }

    @Test
    void streaks() {
        LocalDate today = LocalDate.of(2026, 3, 10);
        List<LocalDate> dates = List.of(today.minusDays(9), today.minusDays(8), today.minusDays(7), today.minusDays(6),
                today.minusDays(2), today.minusDays(1));
        assertThat(FocusService.streaks(dates, today)).containsExactly(2, 4);
        assertThat(FocusService.streaks(List.of(today.minusDays(3)), today)).containsExactly(0, 1);
        assertThat(FocusService.streaks(List.of(), today)).containsExactly(0, 0);
    }
}
