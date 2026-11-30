package com.whereismytime.controller;

import com.whereismytime.dto.AnalyticsSummaryResponse;
import com.whereismytime.dto.PlanVsActualResponse;
import com.whereismytime.dto.TrendResponse;
import com.whereismytime.security.AuthenticatedUser;
import com.whereismytime.service.AnalyticsService;
import com.whereismytime.service.PlanAnalysisService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

@RestController
@RequestMapping("/api")
public class AnalyticsController {

    private final PlanAnalysisService planAnalysisService;
    private final AnalyticsService analyticsService;

    public AnalyticsController(PlanAnalysisService planAnalysisService, AnalyticsService analyticsService) {
        this.planAnalysisService = planAnalysisService;
        this.analyticsService = analyticsService;
    }

    /** Plan vs reality for a date range (defaults to today, max 92 days). */
    @GetMapping("/analysis/plan-vs-actual")
    public PlanVsActualResponse planVsActual(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return planAnalysisService.analyse(user.id(), from, to);
    }

    /** Totals, category shares, daily series, weekday pattern, productive days, postponed tasks. */
    @GetMapping("/analytics/summary")
    public AnalyticsSummaryResponse summary(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) Long categoryId) {
        return analyticsService.summary(user.id(), from, to, categoryId);
    }

    /** Weekly or monthly trend ending with the current period. */
    @GetMapping("/analytics/trends")
    public TrendResponse trends(@AuthenticationPrincipal AuthenticatedUser user,
                                @RequestParam(defaultValue = "WEEK") TrendResponse.Granularity granularity,
                                @RequestParam(required = false) Integer periods,
                                @RequestParam(required = false) Long categoryId) {
        return analyticsService.trends(user.id(), granularity, periods, categoryId);
    }
}
