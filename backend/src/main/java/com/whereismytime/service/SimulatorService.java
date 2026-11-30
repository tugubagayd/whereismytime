package com.whereismytime.service;

import com.whereismytime.dto.SimulatorDtos.Allocation;
import com.whereismytime.dto.SimulatorDtos.Baseline;
import com.whereismytime.dto.SimulatorDtos.BaselineCategory;
import com.whereismytime.dto.SimulatorDtos.ScenarioRequest;
import com.whereismytime.dto.SimulatorDtos.ScenarioResponse;
import com.whereismytime.dto.SimulatorDtos.SimulationRequest;
import com.whereismytime.dto.SimulatorDtos.SimulationResult;
import com.whereismytime.dto.SimulatorDtos.SimulationRow;
import com.whereismytime.dto.SimulatorDtos.SimulationTotals;
import com.whereismytime.entity.Category;
import com.whereismytime.entity.Productivity;
import com.whereismytime.entity.ScenarioAllocation;
import com.whereismytime.entity.SimulationScenario;
import com.whereismytime.entity.User;
import com.whereismytime.exception.BadRequestException;
import com.whereismytime.exception.ConflictException;
import com.whereismytime.exception.ResourceNotFoundException;
import com.whereismytime.repository.SimulationScenarioRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static com.whereismytime.util.DurationText.amount;

/**
 * What-If simulator: re-allocates the user's recorded daily averages. It is arithmetic on real data — it
 * shows how time would be redistributed if the proposal were followed, never a prediction of outcomes.
 */
@Service
@Transactional
public class SimulatorService {

    static final long DAY = 24 * 3600;
    static final long AWAKE_WARNING = 16 * 3600;

    private final TimeAggregationService aggregation;
    private final SimulationScenarioRepository scenarioRepository;
    private final CategoryService categoryService;
    private final UserService userService;

    public SimulatorService(TimeAggregationService aggregation, SimulationScenarioRepository scenarioRepository,
                            CategoryService categoryService, UserService userService) {
        this.aggregation = aggregation;
        this.scenarioRepository = scenarioRepository;
        this.categoryService = categoryService;
        this.userService = userService;
    }

    /** Averages over the last {@code days} complete days (today is excluded because it is not over yet). */
    @Transactional(readOnly = true)
    public Baseline baseline(Long userId, int days) {
        if (days < 7 || days > 90) {
            throw new BadRequestException("days must be between 7 and 90");
        }
        User user = userService.requireUser(userId);
        LocalDate to = aggregation.today(user).minusDays(1);
        LocalDate from = to.minusDays(days - 1L);
        Map<LocalDate, Map<Long, Long>> actual = aggregation.actual(userId, from, to, null);
        Map<Long, Long> totals = new HashMap<>();
        Map<Long, Set<LocalDate>> activeDaysPerCategory = new HashMap<>();
        actual.forEach((date, byCat) -> byCat.forEach((cat, secs) -> {
            if (secs > 0) {
                totals.merge(cat, secs, Long::sum);
                activeDaysPerCategory.computeIfAbsent(cat, k -> new HashSet<>()).add(date);
            }
        }));
        List<BaselineCategory> categories = aggregation.categories(userId).values().stream()
                .filter(c -> !c.isArchived() || totals.containsKey(c.getId()))
                .map(c -> new BaselineCategory(c.getId(), c.getName(), c.getColor(), c.getProductivity(),
                        totals.getOrDefault(c.getId(), 0L) / days, totals.getOrDefault(c.getId(), 0L),
                        activeDaysPerCategory.getOrDefault(c.getId(), Set.of()).size()))
                .sorted(Comparator.comparingLong(BaselineCategory::averageDailySeconds).reversed()
                        .thenComparing(BaselineCategory::name))
                .toList();
        int activeDays = (int) actual.values().stream().filter(m -> m.values().stream().anyMatch(v -> v > 0)).count();
        long totalDaily = totals.values().stream().mapToLong(Long::longValue).sum() / days;
        return new Baseline(from, to, days, activeDays, totalDaily, categories);
    }

    @Transactional(readOnly = true)
    public SimulationResult simulate(Long userId, SimulationRequest request) {
        Baseline baseline = baseline(userId, request.baselineDays());
        Map<Long, Integer> proposed = validateAllocations(userId, request.allocations(), baseline);

        List<SimulationRow> rows = new ArrayList<>();
        long currentTotal = 0, proposedTotal = 0, freed = 0, added = 0;
        Map<Productivity, long[]> byType = new HashMap<>(); // [current, proposed]
        for (BaselineCategory c : baseline.categories()) {
            long current = c.averageDailySeconds();
            long next = proposed.containsKey(c.categoryId()) ? proposed.get(c.categoryId()) * 60L : current;
            long delta = next - current;
            rows.add(new SimulationRow(c.categoryId(), c.name(), c.color(), c.productivity(), current, next, delta,
                    delta * 7, delta * 30, delta * 84));
            currentTotal += current;
            proposedTotal += next;
            if (delta < 0) freed -= delta;
            else added += delta;
            long[] t = byType.computeIfAbsent(c.productivity(), k -> new long[2]);
            t[0] += current;
            t[1] += next;
        }
        if (proposedTotal > DAY) {
            throw new BadRequestException("The proposed allocation adds up to more than 24 hours per day");
        }
        long[] prod = byType.getOrDefault(Productivity.PRODUCTIVE, new long[2]);
        long[] dist = byType.getOrDefault(Productivity.DISTRACTING, new long[2]);
        long[] neut = byType.getOrDefault(Productivity.NEUTRAL, new long[2]);
        SimulationTotals totals = new SimulationTotals(currentTotal, proposedTotal, prod[0], prod[1], dist[0], dist[1],
                neut[0], neut[1], (prod[1] - prod[0]) * 7, (dist[1] - dist[0]) * 7, freed * 7, added * 7);
        return new SimulationResult(baseline, rows, totals, warnings(baseline, totals, freed, added),
                advice(rows, totals));
    }

    private static List<String> warnings(Baseline b, SimulationTotals t, long freedDaily, long addedDaily) {
        List<String> w = new ArrayList<>();
        if (b.activeDays() < b.days() / 2) {
            w.add("Only " + b.activeDays() + " of the last " + b.days() + " days have records, so these averages may understate your real time use.");
        }
        if (t.proposedDailySeconds() > AWAKE_WARNING) {
            w.add("The proposal fills " + amount(t.proposedDailySeconds()) + " per day, leaving less than 8 hours for sleep and untracked time.");
        }
        if (addedDaily - freedDaily > 30 * 60) {
            w.add("You add " + amount(addedDaily - freedDaily) + " per day more than you free up — that time has to come from hours you do not track today.");
        }
        return w;
    }

    /** Plain statements derived from the result; no invented outcomes. */
    private static List<String> advice(List<SimulationRow> rows, SimulationTotals t) {
        List<String> a = new ArrayList<>();
        SimulationRow biggestCut = rows.stream().filter(r -> r.deltaDailySeconds() < 0)
                .min(Comparator.comparingLong(SimulationRow::deltaDailySeconds)).orElse(null);
        SimulationRow biggestGain = rows.stream().filter(r -> r.deltaDailySeconds() > 0)
                .max(Comparator.comparingLong(SimulationRow::deltaDailySeconds)).orElse(null);
        if (biggestCut == null && biggestGain == null) {
            a.add("Move the sliders to compare a different daily allocation with your recorded averages.");
            return a;
        }
        if (biggestCut != null && biggestGain != null) {
            long moved = Math.min(-biggestCut.deltaDailySeconds(), biggestGain.deltaDailySeconds());
            a.add("Moving " + amount(moved) + " a day from " + biggestCut.name() + " to " + biggestGain.name()
                    + " redistributes " + amount(moved * 7) + " per week (" + amount(moved * 84) + " over 12 weeks).");
        } else if (biggestCut != null) {
            a.add("Reducing " + biggestCut.name() + " by " + amount(-biggestCut.deltaDailySeconds()) + " a day frees "
                    + amount(-biggestCut.deltaWeeklySeconds()) + " per week.");
        } else {
            a.add("Adding " + amount(biggestGain.deltaDailySeconds()) + " of " + biggestGain.name() + " a day means "
                    + amount(biggestGain.deltaWeeklySeconds()) + " more per week.");
        }
        if (t.productiveProposedDaily() != t.productiveCurrentDaily()) {
            long diff = t.productiveProposedDaily() - t.productiveCurrentDaily();
            a.add("Productive time would " + (diff > 0 ? "rise" : "fall") + " from " + amount(t.productiveCurrentDaily())
                    + " to " + amount(t.productiveProposedDaily()) + " a day, if the plan were followed.");
        }
        a.add("This is a simulation of how your recorded time would be redistributed, not a prediction of results.");
        return a;
    }

    private Map<Long, Integer> validateAllocations(Long userId, List<Allocation> allocations, Baseline baseline) {
        Map<Long, Integer> proposed = new HashMap<>();
        Set<Long> known = new HashSet<>();
        baseline.categories().forEach(c -> known.add(c.categoryId()));
        for (Allocation a : allocations) {
            if (!known.contains(a.categoryId())) {
                categoryService.requireOwned(userId, a.categoryId()); // 404 for foreign ids
                throw new BadRequestException("Category is archived and has no recent records");
            }
            if (proposed.put(a.categoryId(), a.proposedMinutesPerDay()) != null) {
                throw new BadRequestException("Each category may appear only once");
            }
        }
        long total = proposed.values().stream().mapToLong(Integer::longValue).sum() * 60;
        if (total > DAY) {
            throw new BadRequestException("The proposed allocation adds up to more than 24 hours per day");
        }
        return proposed;
    }

    // ----------------------------------------------------------------------------------- scenarios

    @Transactional(readOnly = true)
    public List<ScenarioResponse> scenarios(Long userId) {
        return scenarioRepository.findByUserIdOrderByUpdatedAtDesc(userId).stream().map(SimulatorService::toResponse).toList();
    }

    public ScenarioResponse create(Long userId, ScenarioRequest request) {
        String name = request.name().trim();
        if (scenarioRepository.existsByUserIdAndNameIgnoreCase(userId, name)) {
            throw new ConflictException("A scenario named '" + name + "' already exists");
        }
        SimulationScenario s = new SimulationScenario();
        s.setUser(userService.requireUser(userId));
        apply(userId, s, request, name);
        return toResponse(scenarioRepository.saveAndFlush(s));
    }

    public ScenarioResponse update(Long userId, Long id, ScenarioRequest request) {
        SimulationScenario s = requireOwned(userId, id);
        String name = request.name().trim();
        if (scenarioRepository.existsByUserIdAndNameIgnoreCaseAndIdNot(userId, name, id)) {
            throw new ConflictException("A scenario named '" + name + "' already exists");
        }
        s.getAllocations().clear();
        scenarioRepository.flush(); // remove old rows before re-inserting (unique scenario/category)
        apply(userId, s, request, name);
        return toResponse(scenarioRepository.saveAndFlush(s));
    }

    public void delete(Long userId, Long id) {
        scenarioRepository.delete(requireOwned(userId, id));
    }

    private void apply(Long userId, SimulationScenario s, ScenarioRequest request, String name) {
        Set<Long> seen = new HashSet<>();
        long total = 0;
        for (Allocation a : request.allocations()) {
            if (!seen.add(a.categoryId())) {
                throw new BadRequestException("Each category may appear only once");
            }
            total += a.proposedMinutesPerDay();
            Category c = categoryService.requireOwned(userId, a.categoryId());
            s.getAllocations().add(new ScenarioAllocation(s, c, a.proposedMinutesPerDay()));
        }
        if (total * 60 > DAY) {
            throw new BadRequestException("The proposed allocation adds up to more than 24 hours per day");
        }
        s.setName(name);
        s.setBaselineDays(request.baselineDays());
    }

    private SimulationScenario requireOwned(Long userId, Long id) {
        return scenarioRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Scenario not found"));
    }

    private static ScenarioResponse toResponse(SimulationScenario s) {
        return new ScenarioResponse(s.getId(), s.getName(), s.getBaselineDays(),
                s.getAllocations().stream().map(a -> new Allocation(a.getCategory().getId(), a.getProposedMinutes())).toList(),
                s.getUpdatedAt());
    }
}
