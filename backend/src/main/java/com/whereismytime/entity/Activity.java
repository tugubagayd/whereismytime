package com.whereismytime.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;

/**
 * An <b>actual</b> time record. A record without an end time is a running timer.
 */
@Entity
@Table(name = "activities")
public class Activity extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "category_id", nullable = false)
    private Category category;

    /** Optional link to the plan item this record fulfils (planned and actual stay separate tables). */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "planned_task_id")
    private PlannedTask plannedTask;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(length = 1000)
    private String description;

    @Column(name = "start_time", nullable = false)
    private Instant startTime;

    @Column(name = "end_time")
    private Instant endTime;

    @Column(name = "duration_seconds")
    private Long durationSeconds;

    @Column(name = "activity_date", nullable = false)
    private LocalDate activityDate;

    public boolean isRunning() {
        return endTime == null;
    }

    /**
     * Sets the interval and derives duration and calendar date (in the owner's timezone) from it,
     * so these values can never disagree with each other.
     */
    public void applyInterval(Instant start, Instant end) {
        this.startTime = start;
        this.endTime = end;
        this.durationSeconds = end == null ? null : Duration.between(start, end).getSeconds();
        this.activityDate = start.atZone(user.zoneId()).toLocalDate();
    }

    public User getUser() {
        return user;
    }

    public void setUser(User user) {
        this.user = user;
    }

    public Category getCategory() {
        return category;
    }

    public void setCategory(Category category) {
        this.category = category;
    }

    public PlannedTask getPlannedTask() {
        return plannedTask;
    }

    public void setPlannedTask(PlannedTask plannedTask) {
        this.plannedTask = plannedTask;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public Instant getStartTime() {
        return startTime;
    }

    public Instant getEndTime() {
        return endTime;
    }

    public Long getDurationSeconds() {
        return durationSeconds;
    }

    public LocalDate getActivityDate() {
        return activityDate;
    }
}
