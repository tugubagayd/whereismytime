package com.whereismytime.controller;

import com.whereismytime.dto.ActivityRequest;
import com.whereismytime.dto.ActivityResponse;
import com.whereismytime.dto.PageResponse;
import com.whereismytime.dto.TimerStartRequest;
import com.whereismytime.security.AuthenticatedUser;
import com.whereismytime.service.ActivityService;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/activities")
public class ActivityController {

    private final ActivityService activityService;

    public ActivityController(ActivityService activityService) {
        this.activityService = activityService;
    }

    @GetMapping
    public PageResponse<ActivityResponse> list(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return activityService.list(user.id(), from, to, categoryId, q, page, size);
    }

    @GetMapping("/{id}")
    public ActivityResponse get(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        return activityService.get(user.id(), id);
    }

    @PostMapping
    public ResponseEntity<ActivityResponse> create(@AuthenticationPrincipal AuthenticatedUser user,
                                                   @Valid @RequestBody ActivityRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(activityService.create(user.id(), request));
    }

    @PutMapping("/{id}")
    public ActivityResponse update(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id,
                                   @Valid @RequestBody ActivityRequest request) {
        return activityService.update(user.id(), id, request);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        activityService.delete(user.id(), id);
        return ResponseEntity.noContent().build();
    }

    /** Returns the running timer, or 204 when none is running. */
    @GetMapping("/timer")
    public ResponseEntity<ActivityResponse> currentTimer(@AuthenticationPrincipal AuthenticatedUser user) {
        return activityService.currentTimer(user.id())
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.noContent().build());
    }

    @PostMapping("/timer/start")
    public ResponseEntity<ActivityResponse> startTimer(@AuthenticationPrincipal AuthenticatedUser user,
                                                       @Valid @RequestBody TimerStartRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(activityService.startTimer(user.id(), request));
    }

    @PostMapping("/timer/stop")
    public ActivityResponse stopTimer(@AuthenticationPrincipal AuthenticatedUser user) {
        return activityService.stopTimer(user.id());
    }
}
