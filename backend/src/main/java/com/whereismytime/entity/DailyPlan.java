package com.whereismytime.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.time.LocalDate;

/** The plan of one user for one calendar day (in the user's timezone). */
@Entity
@Table(name = "daily_plans")
public class DailyPlan extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "plan_date", nullable = false)
    private LocalDate planDate;

    @Column(length = 2000)
    private String notes;

    public DailyPlan() {
    }

    public DailyPlan(User user, LocalDate planDate) {
        this.user = user;
        this.planDate = planDate;
    }

    public User getUser() {
        return user;
    }

    public LocalDate getPlanDate() {
        return planDate;
    }

    public String getNotes() {
        return notes;
    }

    public void setNotes(String notes) {
        this.notes = notes;
    }
}
