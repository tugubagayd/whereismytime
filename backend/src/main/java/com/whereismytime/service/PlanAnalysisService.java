package com.whereismytime.service;

import com.whereismytime.dto.Insight;
import com.whereismytime.dto.Insight.Tone;
import com.whereismytime.dto.PlanVsActualResponse;
import com.whereismytime.dto.PlanVsActualResponse.CategoryComparison;
import com.whereismytime.dto.PlanVsActualResponse.ComparisonStatus;
import com.whereismytime.dto.PlanVsActualResponse.DayComparison;
import com.whereismytime.dto.PlanVsActualResponse.Outcome;
import com.whereismytime.dto.PlanVsActualResponse.Summary;
import com.whereismytime.dto.PlanVsActualResponse.TaskOutcome;
import com.whereismytime.entity.Category;
import com.whereismytime.entity.PlannedTask;
import com.whereismytime.entity.Productivity;
import com.whereismytime.entity.TaskStatus;
import com.whereismytime.entity.User;
import com.whereismytime.exception.BadRequestException;
import com.whereismytime.mapper.TaskMapper;
import com.whereismytime.repository.PlannedTaskRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static com.whereismytime.service.TimeAggregationService.round1;
import static com.whereismytime.service.TimeAggregationService.sum;
import static com.whereismytime.util.DurationText.amount;
import static com.whereismytime.util.DurationText.difference;

/**
 * Compares planned tasks with recorded activities.
 *
 * <p>Rules that keep the comparison fair:
 * <ul>
 *   <li>Only <i>due</i> planned time is judged: future tasks and the not-yet-reached part of today's tasks
 *       are excluded, so a plan for this evening is not reported as "under plan" in the morning.</li>
 *   <li>Small deviations (below max(15 min, 10 %)) count as on track.</li>
 *   <li>Whether a deviation is good or bad depends on the user's own category classification.</li>
 * </ul>
 */
@Service
@Transactional(readOnly = true)
public class PlanAnalysisService {

    static final int MAX_RANGE_DAYS = 92;
    static final long MIN_DEVIATION_SECONDS = 15 * 60;
    static final double MIN_DEVIATION_RATIO = 0.10;
    static final long MIN_UNPLANNED_SECONDS = 30 * 60;

    private final PlannedTaskRepository taskRepository;
    private final PlannerService plannerService;
    private final TimeAggregationService aggregation;
    private final UserService userService;
    private final TaskMapper taskMapper;
    private final Clock clock;

    public PlanAnalysisService(PlannedTaskRepository taskRepository, PlannerService plannerService,
                               TimeAggregationService aggregation, UserService userService, TaskMapper taskMapper,
                               Clock clock) {
        this.taskRepository = taskRepository;
        this.plannerService = plannerService;
        this.aggregation = aggregation;
        this.userService = userService;
        this.taskMapper = taskMapper;
        this.clock = clock;
    }

    public PlanVsActualResponse analyse(Long userId, LocalDate from, LocalDate to) {
        User user = userService.requireUser(userId);
        LocalDate today = aggregation.today(user);
        LocalDate start = from == null ? today : from;
        LocalDate end = to == null ? start : to;
        if (start.isAfter(end)) {
            throw new BadRequestException("'from' must not be after 'to'");
        }
        if (ChronoUnit.DAYS.between(start, end) >= MAX_RANGE_DAYS) {
            throw new BadRequestException("The range can span at most " + MAX_RANGE_DAYS + " days");
        }

        Map<Long, Category> categories = aggregation.categories(userId);
        List<PlannedTask> tasks = taskRepository.findInRange(userId, start, end);
        Map<Long, Long> linked = plannerService.linkedActuals(userId, tasks);
        Map<LocalDate, Map<Long, Long>> actual = aggregation.actual(userId, start, end, null);
        LocalTime nowLocal = LocalTime.now(clock.withZone(user.zoneId()));

        // --- categories -------------------------------------------------------------------------
        Map<Long, long[]> perCategory = new HashMap<>(); // [planned, due, actual]
        for (PlannedTask t : tasks) {
            long[] v = perCategory.computeIfAbsent(t.getCategory().getId(), k -> new long[3]);
            v[0] += t.plannedSeconds();
            v[1] += dueSeconds(t, today, nowLocal);
        }
        actual.values().forEach(day -> day.forEach((cat, secs) ->
                perCategory.computeIfAbsent(cat, k -> new long[3])[2] += secs));

        List<CategoryComparison> comparisons = new ArrayList<>();
        long plannedTotal = 0;
        long dueTotal = 0;
        long coveredDue = 0;
        for (var e : perCategory.entrySet()) {
            Category c = categories.get(e.getKey());
            long planned = e.getValue()[0];
            long due = e.getValue()[1];
            long act = e.getValue()[2];
            plannedTotal += planned;
            dueTotal += due;
            coveredDue += Math.min(due, act);
            Double completion = due > 0 ? round1(act * 100.0 / due) : null;
            comparisons.add(new CategoryComparison(e.getKey(), c == null ? "Unknown" : c.getName(),
                    c == null ? "#94a3b8" : c.getColor(), c == null ? Productivity.NEUTRAL : c.getProductivity(),
                    planned, due, act, act - due, completion, status(planned, due, act)));
        }
        comparisons.sort(Comparator.comparingLong((CategoryComparison c) -> Math.max(c.plannedSeconds(), c.actualSeconds()))
                .reversed());

        // --- days -------------------------------------------------------------------------------
        Map<LocalDate, List<PlannedTask>> tasksByDay = new HashMap<>();
        tasks.forEach(t -> tasksByDay.computeIfAbsent(t.getPlan().getPlanDate(), d -> new ArrayList<>()).add(t));
        List<DayComparison> days = new ArrayList<>();
        int overplanned = 0;
        for (LocalDate d = start; !d.isAfter(end); d = d.plusDays(1)) {
            List<PlannedTask> dayTasks = tasksByDay.getOrDefault(d, List.of());
            long planned = dayTasks.stream().mapToLong(PlannedTask::plannedSeconds).sum();
            long act = sum(actual.get(d));
            boolean isOverplanned = d.isBefore(today) && planned > 0 && planned > act;
            if (isOverplanned) {
                overplanned++;
            }
            int completed = (int) dayTasks.stream().filter(t -> t.getStatus() == TaskStatus.COMPLETED).count();
            days.add(new DayComparison(d, planned, act, dayTasks.size(), completed, isOverplanned));
        }

        // --- tasks ------------------------------------------------------------------------------
        List<TaskOutcome> outcomes = new ArrayList<>();
        int completed = 0, pending = 0, missed = 0, skipped = 0;
        for (PlannedTask t : tasks) {
            Outcome outcome = outcome(t, today);
            switch (outcome) {
                case COMPLETED -> completed++;
                case PENDING -> pending++;
                case MISSED -> missed++;
                case SKIPPED -> skipped++;
            }
            long linkedSeconds = linked.getOrDefault(t.getId(), 0L);
            Double linkedPercent = linkedSeconds > 0 ? round1(linkedSeconds * 100.0 / t.plannedSeconds()) : null;
            outcomes.add(new TaskOutcome(taskMapper.toResponse(t, linkedSeconds), outcome, linkedPercent));
        }
        int decided = completed + missed + skipped; // pending tasks are not judged yet
        Double taskCompletion = decided > 0 ? round1(completed * 100.0 / decided) : null;
        Double cover = dueTotal > 0 ? round1(coveredDue * 100.0 / dueTotal) : null;
        long actualTotal = actual.values().stream().mapToLong(TimeAggregationService::sum).sum();

        Summary summary = new Summary(plannedTotal, dueTotal, actualTotal, cover, tasks.size(), completed, pending,
                missed, skipped, taskCompletion, overplanned);
        List<Insight> insights = insights(comparisons, summary, end.isBefore(today) ? null : today, decided);
        return new PlanVsActualResponse(start, end, today, summary, comparisons, days, outcomes, insights);
    }

    /** Planned seconds of a task that should already have happened by now. */
    static long dueSeconds(PlannedTask t, LocalDate today, LocalTime nowLocal) {
        LocalDate date = t.getPlan().getPlanDate();
        if (date.isBefore(today) || t.getStatus() != TaskStatus.PLANNED) {
            return t.plannedSeconds();
        }
        if (date.isAfter(today) || !nowLocal.isAfter(t.getPlannedStart())) {
            return 0;
        }
        long elapsed = Duration.between(t.getPlannedStart(), nowLocal).getSeconds();
        return Math.min(elapsed, t.plannedSeconds());
    }

    static ComparisonStatus status(long planned, long due, long actual) {
        if (planned == 0) {
            return ComparisonStatus.UNPLANNED;
        }
        if (due == 0) {
            return actual > 0 && significant(actual, 0) ? ComparisonStatus.OVER_PLAN : ComparisonStatus.UPCOMING;
        }
        if (actual == 0) {
            return ComparisonStatus.NOT_STARTED;
        }
        if (!significant(actual - due, due)) {
            return ComparisonStatus.ON_TRACK;
        }
        return actual > due ? ComparisonStatus.OVER_PLAN : ComparisonStatus.UNDER_PLAN;
    }

    static boolean significant(long diff, long base) {
        return Math.abs(diff) >= Math.max(MIN_DEVIATION_SECONDS, base * MIN_DEVIATION_RATIO);
    }

    static Outcome outcome(PlannedTask t, LocalDate today) {
        return switch (t.getStatus()) {
            case COMPLETED -> Outcome.COMPLETED;
            case SKIPPED -> Outcome.SKIPPED;
            case PLANNED -> t.getPlan().getPlanDate().isBefore(today) ? Outcome.MISSED : Outcome.PENDING;
        };
    }

    private static List<Insight> insights(List<CategoryComparison> categories, Summary summary,
                                          LocalDate inProgressDay, int decidedTasks) {
        List<Insight> result = new ArrayList<>();
        if (summary.tasksTotal() == 0) {
            result.add(new Insight("NO_PLAN", Tone.NEUTRAL,
                    "There is no plan for this period yet. Add tasks in the Daily Planner to compare plans with reality.",
                    null, null, null));
        }

        List<CategoryComparison> notable = categories.stream()
                .filter(c -> switch (c.status()) {
                    case OVER_PLAN, UNDER_PLAN, NOT_STARTED -> true;
                    case UNPLANNED -> c.productivity() == Productivity.DISTRACTING
                            && c.actualSeconds() >= MIN_UNPLANNED_SECONDS;
                    default -> false;
                })
                .sorted(Comparator.comparingLong((CategoryComparison c) -> Math.abs(c.differenceSeconds())).reversed())
                .limit(5)
                .toList();
        for (CategoryComparison c : notable) {
            result.add(categoryInsight(c));
        }

        Set<ComparisonStatus> judged = new HashSet<>();
        categories.stream().filter(c -> c.dueSeconds() > 0).forEach(c -> judged.add(c.status()));
        if (!judged.isEmpty() && judged.stream().allMatch(s -> s == ComparisonStatus.ON_TRACK)) {
            result.add(new Insight("ON_TRACK", Tone.POSITIVE,
                    "Your recorded time matches your plan in every planned category so far.",
                    null, summary.dueSeconds(), summary.actualSeconds()));
        }

        if (decidedTasks > 0) {
            double pct = summary.taskCompletionPercent();
            Tone tone = pct >= 80 ? Tone.POSITIVE : pct < 50 ? Tone.ATTENTION : Tone.NEUTRAL;
            result.add(new Insight("TASK_COMPLETION", tone,
                    "You completed %d of %d planned tasks (%s%%).".formatted(summary.tasksCompleted(), decidedTasks,
                            formatPercent(pct)), null, null, null));
        }
        if (summary.tasksMissed() > 0) {
            result.add(new Insight("MISSED_TASKS", Tone.ATTENTION,
                    "%d %s left open on past days. Reschedule or skip them to keep your plan realistic."
                            .formatted(summary.tasksMissed(), summary.tasksMissed() == 1 ? "task was" : "tasks were"),
                    null, null, null));
        }
        if (summary.overplannedDays() > 0) {
            result.add(new Insight("OVERPLANNED_DAYS", Tone.NEUTRAL,
                    "On %d %s you planned more time than you tracked in total. Smaller plans may be easier to follow."
                            .formatted(summary.overplannedDays(), summary.overplannedDays() == 1 ? "day" : "days"),
                    null, null, null));
        }
        if (inProgressDay != null && summary.tasksPending() > 0) {
            result.add(new Insight("IN_PROGRESS", Tone.NEUTRAL,
                    "Today is still in progress: only planned time that should already have happened is compared.",
                    null, null, null));
        }
        return result;
    }

    private static Insight categoryInsight(CategoryComparison c) {
        String name = c.name();
        long due = c.dueSeconds();
        long act = c.actualSeconds();
        Productivity p = c.productivity();
        String message;
        Tone tone;
        String type;
        switch (c.status()) {
            case OVER_PLAN -> {
                type = "OVER_PLAN";
                message = due == 0
                        ? "You already spent %s on %s, which you planned for later.".formatted(amount(act), name)
                        : "Your %s time was %s higher than planned (%s instead of %s)."
                        .formatted(name, difference(act - due), amount(act), amount(due));
                tone = p == Productivity.DISTRACTING ? Tone.ATTENTION
                        : p == Productivity.PRODUCTIVE ? Tone.POSITIVE : Tone.NEUTRAL;
            }
            case UNDER_PLAN -> {
                type = "UNDER_PLAN";
                message = "You planned %s of %s, but your actual %s time was %s."
                        .formatted(amount(due), name, name, amount(act));
                tone = underTone(p);
            }
            case NOT_STARTED -> {
                type = "NOT_STARTED";
                message = "You planned %s of %s, but no %s time was recorded.".formatted(amount(due), name, name);
                tone = underTone(p);
            }
            default -> {
                type = "UNPLANNED";
                message = "You spent %s on %s without planning it.".formatted(amount(act), name);
                tone = Tone.ATTENTION;
            }
        }
        return new Insight(type, tone, message, c.categoryId(), due, act);
    }

    private static Tone underTone(Productivity p) {
        return switch (p) {
            case PRODUCTIVE -> Tone.ATTENTION;
            case DISTRACTING -> Tone.POSITIVE;
            case NEUTRAL -> Tone.NEUTRAL;
        };
    }

    private static String formatPercent(double v) {
        return v == Math.rint(v) ? String.valueOf((long) v) : String.valueOf(v);
    }
}
