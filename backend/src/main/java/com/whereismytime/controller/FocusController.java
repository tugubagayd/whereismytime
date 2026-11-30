package com.whereismytime.controller;

import com.whereismytime.dto.FocusSessionResponse;
import com.whereismytime.dto.FocusSettings;
import com.whereismytime.dto.FocusStartRequest;
import com.whereismytime.dto.FocusStatsResponse;
import com.whereismytime.dto.PageResponse;
import com.whereismytime.security.AuthenticatedUser;
import com.whereismytime.service.FocusService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/focus")
public class FocusController {

    private final FocusService focusService;

    public FocusController(FocusService focusService) {
        this.focusService = focusService;
    }

    /** The running or paused session, or 204 when none is active. */
    @GetMapping("/current")
    public ResponseEntity<FocusSessionResponse> current(@AuthenticationPrincipal AuthenticatedUser user) {
        return focusService.current(user.id()).map(ResponseEntity::ok).orElseGet(() -> ResponseEntity.noContent().build());
    }

    @PostMapping("/start")
    public ResponseEntity<FocusSessionResponse> start(@AuthenticationPrincipal AuthenticatedUser user,
                                                      @Valid @RequestBody FocusStartRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(focusService.start(user.id(), request));
    }

    @PostMapping("/{id}/pause")
    public FocusSessionResponse pause(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        return focusService.pause(user.id(), id);
    }

    @PostMapping("/{id}/resume")
    public FocusSessionResponse resume(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        return focusService.resume(user.id(), id);
    }

    @PostMapping("/{id}/stop")
    public FocusSessionResponse stop(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        return focusService.stop(user.id(), id);
    }

    @GetMapping("/history")
    public PageResponse<FocusSessionResponse> history(@AuthenticationPrincipal AuthenticatedUser user,
                                                      @RequestParam(defaultValue = "0") int page,
                                                      @RequestParam(defaultValue = "10") int size) {
        return focusService.history(user.id(), page, size);
    }

    @GetMapping("/stats")
    public FocusStatsResponse stats(@AuthenticationPrincipal AuthenticatedUser user) {
        return focusService.stats(user.id());
    }

    @GetMapping("/settings")
    public FocusSettings settings(@AuthenticationPrincipal AuthenticatedUser user) {
        return focusService.getSettings(user.id());
    }

    @PutMapping("/settings")
    public FocusSettings updateSettings(@AuthenticationPrincipal AuthenticatedUser user,
                                        @Valid @RequestBody FocusSettings request) {
        return focusService.updateSettings(user.id(), request);
    }
}
