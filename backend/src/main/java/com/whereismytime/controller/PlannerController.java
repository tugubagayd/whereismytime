package com.whereismytime.controller;

import com.whereismytime.dto.DailyPlanResponse;
import com.whereismytime.dto.NotesRequest;
import com.whereismytime.dto.RescheduleRequest;
import com.whereismytime.dto.TaskRequest;
import com.whereismytime.dto.TaskResponse;
import com.whereismytime.dto.TaskStatusRequest;
import com.whereismytime.security.AuthenticatedUser;
import com.whereismytime.service.PlannerService;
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
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

@RestController
@RequestMapping("/api")
public class PlannerController {

    private final PlannerService plannerService;

    public PlannerController(PlannerService plannerService) {
        this.plannerService = plannerService;
    }

    @GetMapping("/plans/{date}")
    public DailyPlanResponse plan(@AuthenticationPrincipal AuthenticatedUser user,
                                  @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return plannerService.getPlan(user.id(), date);
    }

    @PutMapping("/plans/{date}/notes")
    public DailyPlanResponse notes(@AuthenticationPrincipal AuthenticatedUser user,
                                   @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
                                   @Valid @RequestBody NotesRequest request) {
        return plannerService.updateNotes(user.id(), date, request.notes());
    }

    @PostMapping("/plans/{date}/tasks")
    public ResponseEntity<TaskResponse> createTask(@AuthenticationPrincipal AuthenticatedUser user,
                                                   @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
                                                   @Valid @RequestBody TaskRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(plannerService.createTask(user.id(), date, request));
    }

    @PutMapping("/tasks/{id}")
    public TaskResponse updateTask(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id,
                                   @Valid @RequestBody TaskRequest request) {
        return plannerService.updateTask(user.id(), id, request);
    }

    @DeleteMapping("/tasks/{id}")
    public ResponseEntity<Void> deleteTask(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        plannerService.deleteTask(user.id(), id);
        return ResponseEntity.noContent().build();
    }

    /** Complete, skip or re-open a task. */
    @PutMapping("/tasks/{id}/status")
    public TaskResponse status(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id,
                               @Valid @RequestBody TaskStatusRequest request) {
        return plannerService.setStatus(user.id(), id, request.status());
    }

    @PostMapping("/tasks/{id}/reschedule")
    public TaskResponse reschedule(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id,
                                   @Valid @RequestBody RescheduleRequest request) {
        return plannerService.reschedule(user.id(), id, request);
    }
}
