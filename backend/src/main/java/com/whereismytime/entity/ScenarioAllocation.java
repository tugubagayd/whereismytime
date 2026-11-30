package com.whereismytime.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

/** Proposed minutes per day for one category in a scenario. */
@Entity
@Table(name = "scenario_allocations")
public class ScenarioAllocation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "scenario_id", nullable = false)
    private SimulationScenario scenario;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "category_id", nullable = false)
    private Category category;

    @Column(name = "proposed_minutes", nullable = false)
    private int proposedMinutes;

    public ScenarioAllocation() {
    }

    public ScenarioAllocation(SimulationScenario scenario, Category category, int proposedMinutes) {
        this.scenario = scenario;
        this.category = category;
        this.proposedMinutes = proposedMinutes;
    }

    public Long getId() { return id; }
    public Category getCategory() { return category; }
    public int getProposedMinutes() { return proposedMinutes; }
}
