package com.whereismytime.controller;

import com.whereismytime.dto.DashboardResponse;
import com.whereismytime.security.AuthenticatedUser;
import com.whereismytime.service.DashboardService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {

    private final DashboardService dashboardService;

    public DashboardController(DashboardService dashboardService) {
        this.dashboardService = dashboardService;
    }

    /** Dashboard for the given day (defaults to "today" in the user's timezone). */
    @GetMapping
    public DashboardResponse dashboard(@AuthenticationPrincipal AuthenticatedUser user,
                                       @RequestParam(required = false)
                                       @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return dashboardService.summary(user.id(), date);
    }
}
