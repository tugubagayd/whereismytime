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
import java.time.LocalTime;

/** A <b>planned</b> time block. Never mixed with actual {@link Activity} records. */
@Entity
@Table(name = "planned_tasks")
public class PlannedTask extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "daily_plan_id", nullable = false)
    private DailyPlan plan;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "category_id", nullable = false)
    private Category category;

    @Column(nullable = false, length = 120)
    private String title;

    @Column(length = 1000)
    private String description;

    @Column(name = "planned_start", nullable = false)
    private LocalTime plannedStart;

    @Column(name = "planned_end", nullable = false)
    private LocalTime plannedEnd;

    @Column(name = "planned_minutes", nullable = false)
    private int plannedMinutes;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private Priority priority = Priority.MEDIUM;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 12)
    private TaskStatus status = TaskStatus.PLANNED;

    @Column(name = "postponed_count", nullable = false)
    private int postponedCount;

    @Column(name = "completed_at")
    private Instant completedAt;

    /** Sets the planned window and derives the planned duration from it. */
    public void setTimes(LocalTime start, LocalTime end) {
        this.plannedStart = start;
        this.plannedEnd = end;
        this.plannedMinutes = (int) Duration.between(start, end).toMinutes();
    }

    public void markStatus(TaskStatus newStatus, Instant now) {
        this.status = newStatus;
        this.completedAt = newStatus == TaskStatus.COMPLETED ? now : null;
    }

    public void incrementPostponed() {
        postponedCount++;
    }

    public long plannedSeconds() {
        return plannedMinutes * 60L;
    }

    public DailyPlan getPlan() {
        return plan;
    }

    public void setPlan(DailyPlan plan) {
        this.plan = plan;
    }

    public Category getCategory() {
        return category;
    }

    public void setCategory(Category category) {
        this.category = category;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public LocalTime getPlannedStart() {
        return plannedStart;
    }

    public LocalTime getPlannedEnd() {
        return plannedEnd;
    }

    public int getPlannedMinutes() {
        return plannedMinutes;
    }

    public Priority getPriority() {
        return priority;
    }

    public void setPriority(Priority priority) {
        this.priority = priority;
    }

    public TaskStatus getStatus() {
        return status;
    }

    public int getPostponedCount() {
        return postponedCount;
    }

    public Instant getCompletedAt() {
        return completedAt;
    }
}
