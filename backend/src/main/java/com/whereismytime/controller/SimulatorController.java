package com.whereismytime.controller;

import com.whereismytime.dto.SimulatorDtos.Baseline;
import com.whereismytime.dto.SimulatorDtos.ScenarioRequest;
import com.whereismytime.dto.SimulatorDtos.ScenarioResponse;
import com.whereismytime.dto.SimulatorDtos.SimulationRequest;
import com.whereismytime.dto.SimulatorDtos.SimulationResult;
import com.whereismytime.security.AuthenticatedUser;
import com.whereismytime.service.SimulatorService;
import jakarta.validation.Valid;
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

import java.util.List;

@RestController
@RequestMapping("/api/simulator")
public class SimulatorController {

    private final SimulatorService service;

    public SimulatorController(SimulatorService service) {
        this.service = service;
    }

    /** Recorded average time per category over the last {@code days} complete days. */
    @GetMapping("/baseline")
    public Baseline baseline(@AuthenticationPrincipal AuthenticatedUser user, @RequestParam(defaultValue = "28") int days) {
        return service.baseline(user.id(), days);
    }

    @PostMapping("/simulate")
    public SimulationResult simulate(@AuthenticationPrincipal AuthenticatedUser user, @Valid @RequestBody SimulationRequest request) {
        return service.simulate(user.id(), request);
    }

    @GetMapping("/scenarios")
    public List<ScenarioResponse> scenarios(@AuthenticationPrincipal AuthenticatedUser user) {
        return service.scenarios(user.id());
    }

    @PostMapping("/scenarios")
    public ResponseEntity<ScenarioResponse> create(@AuthenticationPrincipal AuthenticatedUser user, @Valid @RequestBody ScenarioRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(user.id(), request));
    }

    @PutMapping("/scenarios/{id}")
    public ScenarioResponse update(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id,
                                   @Valid @RequestBody ScenarioRequest request) {
        return service.update(user.id(), id, request);
    }

    @DeleteMapping("/scenarios/{id}")
    public ResponseEntity<Void> delete(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        service.delete(user.id(), id);
        return ResponseEntity.noContent().build();
    }
}
