package com.whereismytime.dto;

import com.whereismytime.entity.Productivity;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/** Request/response types of the What-If simulator. */
public final class SimulatorDtos {

    private SimulatorDtos() {
    }

    /**
     * Average recorded time per category over the last {@code days} complete days (yesterday backwards).
     * Days without records count as zero.
     */
    public record Baseline(LocalDate from, LocalDate to, int days, int activeDays, long totalDailySeconds,
                           List<BaselineCategory> categories) {
    }

    public record BaselineCategory(Long categoryId, String name, String color, Productivity productivity,
                                   long averageDailySeconds, long totalSeconds, int activeDays) {
    }

    public record Allocation(@NotNull Long categoryId, @NotNull @Min(0) @Max(1440) Integer proposedMinutesPerDay) {
    }

    /** Categories that are not listed keep their current average. */
    public record SimulationRequest(@NotNull @Min(7) @Max(90) Integer baselineDays,
                                    @NotNull @Size(max = 100) List<@Valid Allocation> allocations) {
    }

    public record SimulationRow(Long categoryId, String name, String color, Productivity productivity,
                                long currentDailySeconds, long proposedDailySeconds, long deltaDailySeconds,
                                long deltaWeeklySeconds, long deltaMonthlySeconds, long delta12WeekSeconds) {
    }

    /**
     * @param freedWeeklySeconds time taken away from categories per week
     * @param addedWeeklySeconds time given to categories per week
     */
    public record SimulationTotals(long currentDailySeconds, long proposedDailySeconds,
                                   long productiveCurrentDaily, long productiveProposedDaily,
                                   long distractingCurrentDaily, long distractingProposedDaily,
                                   long neutralCurrentDaily, long neutralProposedDaily,
                                   long productiveWeeklyChange, long distractingWeeklyChange,
                                   long freedWeeklySeconds, long addedWeeklySeconds) {
    }

    public record SimulationResult(Baseline baseline, List<SimulationRow> rows, SimulationTotals totals,
                                   List<String> warnings, List<String> advice) {
    }

    public record ScenarioRequest(@NotBlank @Size(max = 80) String name,
                                  @NotNull @Min(7) @Max(90) Integer baselineDays,
                                  @NotNull @Size(max = 100) List<@Valid Allocation> allocations) {
    }

    public record ScenarioResponse(Long id, String name, int baselineDays, List<Allocation> allocations,
                                   Instant updatedAt) {
    }
}
