package com.whereismytime.controller;

import com.whereismytime.dto.RecommendationFeedbackRequest;
import com.whereismytime.dto.RecommendationOverview;
import com.whereismytime.security.AuthenticatedUser;
import com.whereismytime.service.RecommendationService;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/recommendations")
public class RecommendationController {

    private final RecommendationService service;

    public RecommendationController(RecommendationService service) {
        this.service = service;
    }

    /** Active recommendations (last 28 days of data), summary, side-panel insights and decision history. */
    @GetMapping
    public RecommendationOverview overview(@AuthenticationPrincipal AuthenticatedUser user) {
        return service.overview(user.id());
    }

    /** Record a decision: ACCEPTED, DISMISSED, COMPLETED, or NEW to restore. Returns the updated overview. */
    @PutMapping("/feedback")
    public RecommendationOverview feedback(@AuthenticationPrincipal AuthenticatedUser user,
                                           @Valid @RequestBody RecommendationFeedbackRequest request) {
        return service.setStatus(user.id(), request.key(), request.status());
    }
}
