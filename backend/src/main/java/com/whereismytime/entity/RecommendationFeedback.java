package com.whereismytime.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

@Entity
@Table(name = "recommendation_feedback")
public class RecommendationFeedback extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "rule_key", nullable = false, length = 120)
    private String ruleKey;

    @Column(nullable = false, length = 200)
    private String title;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 12)
    private RecommendationStatus status;

    public RecommendationFeedback() {
    }

    public RecommendationFeedback(User user, String ruleKey, String title, RecommendationStatus status) {
        this.user = user;
        this.ruleKey = ruleKey;
        this.title = title;
        this.status = status;
    }

    public String getRuleKey() { return ruleKey; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public RecommendationStatus getStatus() { return status; }
    public void setStatus(RecommendationStatus status) { this.status = status; }
}
