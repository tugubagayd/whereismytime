package com.whereismytime.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;

/**
 * A focus or break interval measured by the focus timer. Pauses are accumulated in {@code pausedSeconds},
 * so focused time = (end − start) − paused.
 */
@Entity
@Table(name = "focus_sessions")
public class FocusSession extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "category_id")
    private Category category;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "planned_task_id")
    private PlannedTask plannedTask;

    @Enumerated(EnumType.STRING)
    @Column(name = "session_type", nullable = false, length = 12)
    private FocusSessionType sessionType;

    @Column(length = 120)
    private String title;

    @Column(name = "planned_seconds", nullable = false)
    private int plannedSeconds;

    @Column(name = "started_at", nullable = false)
    private Instant startedAt;

    @Column(name = "ended_at")
    private Instant endedAt;

    @Column(name = "paused_at")
    private Instant pausedAt;

    @Column(name = "paused_seconds", nullable = false)
    private long pausedSeconds;

    @Column(name = "focused_seconds")
    private Long focusedSeconds;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 12)
    private FocusStatus status;

    @Column(name = "session_date", nullable = false)
    private LocalDate sessionDate;

    /** Focused seconds so far (live for an active session), never more than planned. */
    public long focusedAt(Instant now) {
        if (focusedSeconds != null) {
            return focusedSeconds;
        }
        long pausedNow = pausedSeconds + (pausedAt != null ? Duration.between(pausedAt, now).getSeconds() : 0);
        long elapsed = Duration.between(startedAt, now).getSeconds() - pausedNow;
        return Math.max(0, Math.min(plannedSeconds, elapsed));
    }

    public void pause(Instant now) {
        this.status = FocusStatus.PAUSED;
        this.pausedAt = now;
    }

    public void resume(Instant now) {
        this.pausedSeconds += Duration.between(pausedAt, now).getSeconds();
        this.pausedAt = null;
        this.status = FocusStatus.RUNNING;
    }

    /** Ends the session at {@code end}; it is COMPLETED when the planned focus time was reached. */
    public void finish(Instant end, int completionToleranceSeconds) {
        if (pausedAt != null) {
            pausedSeconds += Duration.between(pausedAt, end).getSeconds();
            pausedAt = null;
        }
        this.endedAt = end;
        long focused = Math.max(0, Math.min(plannedSeconds, Duration.between(startedAt, end).getSeconds() - pausedSeconds));
        this.focusedSeconds = focused;
        this.status = focused >= plannedSeconds - completionToleranceSeconds ? FocusStatus.COMPLETED : FocusStatus.INTERRUPTED;
    }

    /** Re-derives the calendar day of the session in the given timezone. */
    public void recomputeDate(java.time.ZoneId zone) {
        this.sessionDate = startedAt.atZone(zone).toLocalDate();
    }

    /** The instant at which a running session reaches its planned duration. */
    public Instant plannedEnd() {
        return startedAt.plusSeconds(plannedSeconds + pausedSeconds);
    }

    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public Category getCategory() { return category; }
    public void setCategory(Category category) { this.category = category; }
    public PlannedTask getPlannedTask() { return plannedTask; }
    public void setPlannedTask(PlannedTask plannedTask) { this.plannedTask = plannedTask; }
    public FocusSessionType getSessionType() { return sessionType; }
    public void setSessionType(FocusSessionType sessionType) { this.sessionType = sessionType; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public int getPlannedSeconds() { return plannedSeconds; }
    public void setPlannedSeconds(int plannedSeconds) { this.plannedSeconds = plannedSeconds; }
    public Instant getStartedAt() { return startedAt; }
    public void setStartedAt(Instant startedAt) { this.startedAt = startedAt; }
    public Instant getEndedAt() { return endedAt; }
    public Instant getPausedAt() { return pausedAt; }
    public long getPausedSeconds() { return pausedSeconds; }
    public Long getFocusedSeconds() { return focusedSeconds; }
    public FocusStatus getStatus() { return status; }
    public void setStatus(FocusStatus status) { this.status = status; }
    public LocalDate getSessionDate() { return sessionDate; }
    public void setSessionDate(LocalDate sessionDate) { this.sessionDate = sessionDate; }
}
