package com.whereismytime.recommendation;

import com.whereismytime.entity.Productivity;
import com.whereismytime.recommendation.AnalysisInput.ActivitySample;
import com.whereismytime.recommendation.AnalysisInput.CategoryInfo;
import com.whereismytime.recommendation.AnalysisInput.TaskSample;
import com.whereismytime.recommendation.Recommendation.Action;
import com.whereismytime.recommendation.Recommendation.Evidence;
import com.whereismytime.recommendation.Recommendation.Priority;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import static com.whereismytime.util.DurationText.amount;

/**
 * Rule-based recommendations computed from recorded data only (no machine learning, no guessing).
 *
 * <p>Five rules, each matching an example from the specification:
 * <ol>
 *   <li>a distracting category regularly exceeds its planned time;</li>
 *   <li>long sessions in a productive category that were unplanned or ran past their plan → split them;</li>
 *   <li>a productive category whose sessions are clearly longer at one time of day;</li>
 *   <li>a task that keeps being postponed;</li>
 *   <li>low completion of planned tasks → plan less per day.</li>
 * </ol>
 * Every rule has a minimum sample size and carries the evidence it is based on. Whether time is "good" or
 * "bad" is never inferred: rules rely on the user's own category classification.
 */
@Component
public class RecommendationEngine {

    /** Below this many days with records the engine does not generate anything. */
    public static final int MIN_ACTIVE_DAYS = 5;

    public List<Recommendation> evaluate(AnalysisInput in) {
        List<Recommendation> result = new ArrayList<>();
        if (activeDays(in) < MIN_ACTIVE_DAYS) {
            return result;
        }
        distractingOverPlan(in, result);
        longSessions(in, result);
        peakTime(in, result);
        postponedTasks(in, result);
        lowPlanCompletion(in, result);
        result.sort(Comparator.comparing(Recommendation::priority)
                .thenComparing(r -> r.benefitSecondsPerWeek() == null ? 0 : -r.benefitSecondsPerWeek()));
        return result;
    }

    // ---------------------------------------------------------------------------------------------
    // Rules
    // ---------------------------------------------------------------------------------------------

    /** A distracting category regularly exceeds its planned time (spec: "more time on social media than planned"). */
    private void distractingOverPlan(AnalysisInput in, List<Recommendation> out) {
        Map<Long, Map<LocalDate, Long>> planned = new HashMap<>();
        for (TaskSample t : in.tasks()) {
            if (!t.date().isAfter(in.today().minusDays(1)) && isType(in, t.categoryId(), Productivity.DISTRACTING)) {
                planned.computeIfAbsent(t.categoryId(), k -> new HashMap<>()).merge(t.date(), t.plannedSeconds(), Long::sum);
            }
        }
        Map<Long, Map<LocalDate, Long>> actual = actualByCategoryAndDay(in);
        for (var e : planned.entrySet()) {
            Long cat = e.getKey();
            int plannedDays = e.getValue().size();
            if (plannedDays < 3) {
                continue;
            }
            int overDays = 0;
            long excess = 0;
            for (var d : e.getValue().entrySet()) {
                long act = actual.getOrDefault(cat, Map.of()).getOrDefault(d.getKey(), 0L);
                long diff = act - d.getValue();
                if (diff >= 600 && act > d.getValue() * 1.2) {
                    overDays++;
                    excess += diff;
                }
            }
            if (overDays < 3 || overDays < Math.ceil(plannedDays * 0.6)) {
                continue;
            }
            String name = name(in, cat);
            long avgExcess = excess / overDays;
            long weekly = Math.round(avgExcess * 7.0 * overDays / plannedDays);
            out.add(new Recommendation("DISTRACTING_OVER_PLAN:" + cat, "DISTRACTING_OVER_PLAN", Priority.HIGH,
                    "Digital Wellbeing",
                    "Reduce " + name + " time",
                    "You consistently spend more time on " + name + " than planned: on " + overDays + " of "
                            + plannedDays + " planned days you went over, by " + amount(avgExcess) + " on average.",
                    "Stop when the planned " + name + " block ends, or plan a shorter block you can keep.",
                    "About " + amount(weekly) + " back per week if you stay within your plan",
                    weekly,
                    List.of(new Evidence("Days over plan", overDays + " / " + plannedDays),
                            new Evidence("Average overrun", amount(avgExcess))),
                    new Action("View plan vs reality", "/analytics?tab=plan")));
        }
    }

    /**
     * Long sessions in a productive category (spec: "divide long study sessions"). Blocks that were planned to be
     * long and kept to their plan (a 3-hour lecture, a work shift) are intentional and not counted.
     */
    private void longSessions(AnalysisInput in, List<Recommendation> out) {
        for (var e : byCategory(in.activities()).entrySet()) {
            if (!isType(in, e.getKey(), Productivity.PRODUCTIVE)) {
                continue;
            }
            List<ActivitySample> sessions = e.getValue();
            List<ActivitySample> longOnes = sessions.stream()
                    .filter(a -> a.seconds() >= 120 * 60 && (a.plannedSeconds() == null || a.seconds() > a.plannedSeconds()))
                    .toList();
            if (longOnes.size() < 3 || longOnes.size() < sessions.size() * 0.3) {
                continue;
            }
            String name = name(in, e.getKey());
            long avg = (long) longOnes.stream().mapToLong(ActivitySample::seconds).average().orElse(0);
            out.add(new Recommendation("LONG_SESSIONS:" + e.getKey(), "LONG_SESSIONS", Priority.MEDIUM, "Deep Work",
                    "Split long " + name + " sessions",
                    longOnes.size() + " of your " + sessions.size() + " " + name
                            + " sessions lasted 2 hours or more without being planned that long (" + amount(avg) + " on average).",
                    "Consider dividing long " + name.toLowerCase() + " sessions into smaller tasks of 50–90 minutes with short breaks.",
                    "Shorter blocks with breaks are easier to start and to sustain",
                    null,
                    List.of(new Evidence("Sessions ≥ 2h", longOnes.size() + " / " + sessions.size()),
                            new Evidence("Average long session", amount(avg))),
                    new Action("Use Focus Mode", "/focus")));
        }
    }

    /** A productive category whose sessions are clearly longer at one time of day (spec: "coding sessions longer in the evening"). */
    private void peakTime(AnalysisInput in, List<Recommendation> out) {
        for (var e : byCategory(in.activities()).entrySet()) {
            if (!isType(in, e.getKey(), Productivity.PRODUCTIVE) || e.getValue().size() < 6) {
                continue;
            }
            Map<String, List<Long>> buckets = new HashMap<>();
            e.getValue().forEach(a -> buckets.computeIfAbsent(bucket(a.start().getHour()), k -> new ArrayList<>()).add(a.seconds()));
            String best = null;
            double bestAvg = 0;
            for (var b : buckets.entrySet()) {
                double avg = b.getValue().stream().mapToLong(Long::longValue).average().orElse(0);
                if (b.getValue().size() >= 3 && avg > bestAvg) {
                    best = b.getKey();
                    bestAvg = avg;
                }
            }
            if (best == null) {
                continue;
            }
            String bestBucket = best;
            List<Long> others = buckets.entrySet().stream().filter(b -> !b.getKey().equals(bestBucket))
                    .flatMap(b -> b.getValue().stream()).toList();
            double othersAvg = others.stream().mapToLong(Long::longValue).average().orElse(0);
            if (others.size() < 3 || bestAvg < othersAvg * 1.25) {
                continue;
            }
            String name = name(in, e.getKey());
            out.add(new Recommendation("PEAK_TIME:" + e.getKey(), "PEAK_TIME", Priority.LOW, "Scheduling",
                    "Schedule " + name + " in the " + best,
                    "Your " + name.toLowerCase() + " sessions are usually longer in the " + best + ": "
                            + amount((long) bestAvg) + " on average, compared with " + amount((long) othersAvg) + " at other times.",
                    "Plan your " + name.toLowerCase() + " blocks in the " + best + " (" + bucketRange(best) + ") when you can.",
                    "Longer, uninterrupted " + name.toLowerCase() + " sessions",
                    null,
                    List.of(new Evidence("Avg in the " + best, amount((long) bestAvg)),
                            new Evidence("Avg at other times", amount((long) othersAvg)),
                            new Evidence("Sessions analysed", String.valueOf(e.getValue().size()))),
                    new Action("Open planner", "/planner")));
        }
    }

    /** Tasks that keep being moved to a later day. */
    private void postponedTasks(AnalysisInput in, List<Recommendation> out) {
        in.tasks().stream()
                .filter(t -> t.postponedCount() >= 2 && !"COMPLETED".equals(t.status()))
                .sorted(Comparator.comparingInt(TaskSample::postponedCount).reversed())
                .limit(2)
                .forEach(t -> out.add(new Recommendation("POSTPONED_TASK:" + t.id(), "POSTPONED_TASK",
                        t.postponedCount() >= 4 ? Priority.HIGH : Priority.MEDIUM, "Planning",
                        "Unblock \"" + t.title() + "\"",
                        "\"" + t.title() + "\" has been postponed " + t.postponedCount() + " times.",
                        "Break it into a small first step (30–45 minutes) and schedule that step at a time you usually follow your plan.",
                        "Less carry-over between days",
                        null,
                        List.of(new Evidence("Times postponed", String.valueOf(t.postponedCount())),
                                new Evidence("Planned length", amount(t.plannedSeconds()))),
                        new Action("Open planner", "/planner"))));
    }

    /** Low completion of planned tasks → the plans are larger than the days allow. */
    private void lowPlanCompletion(AnalysisInput in, List<Recommendation> out) {
        List<TaskSample> decided = in.tasks().stream().filter(t -> t.date().isBefore(in.today())).toList();
        if (decided.size() < 8) {
            return;
        }
        long completed = decided.stream().filter(t -> "COMPLETED".equals(t.status())).count();
        double rate = completed * 100.0 / decided.size();
        if (rate >= 60) {
            return;
        }
        long planDays = decided.stream().map(TaskSample::date).distinct().count();
        double plannedPerDay = (double) decided.size() / planDays;
        double donePerDay = (double) completed / planDays;
        out.add(new Recommendation("LOW_PLAN_COMPLETION", "LOW_PLAN_COMPLETION", rate < 40 ? Priority.HIGH : Priority.MEDIUM,
                "Planning",
                "Make your daily plans smaller",
                "You completed " + completed + " of " + decided.size() + " planned tasks (" + Math.round(rate)
                        + "%). On average you plan " + oneDecimal(plannedPerDay) + " tasks a day and finish " + oneDecimal(donePerDay) + ".",
                "Plan about " + Math.max(1, Math.round(donePerDay + 1)) + " tasks a day and add more only after finishing them.",
                "A plan you can actually follow",
                null,
                List.of(new Evidence("Task completion", Math.round(rate) + "%"),
                        new Evidence("Planned per day", oneDecimal(plannedPerDay))),
                new Action("Open planner", "/planner")));
    }

    // ---------------------------------------------------------------------------------------------
    // Side-panel insights
    // ---------------------------------------------------------------------------------------------

    public record PeakZone(String label, String range, long averageSeconds, int sessions) {
    }

    /** The time of day in which productive sessions are longest on average (≥ 3 sessions). */
    public PeakZone peakZone(AnalysisInput in) {
        Map<String, List<Long>> buckets = new HashMap<>();
        in.activities().stream().filter(a -> isType(in, a.categoryId(), Productivity.PRODUCTIVE))
                .forEach(a -> buckets.computeIfAbsent(bucket(a.start().getHour()), k -> new ArrayList<>()).add(a.seconds()));
        return buckets.entrySet().stream()
                .filter(b -> b.getValue().size() >= 3)
                .map(b -> new PeakZone(b.getKey(), bucketRange(b.getKey()),
                        (long) b.getValue().stream().mapToLong(Long::longValue).average().orElse(0), b.getValue().size()))
                .max(Comparator.comparingLong(PeakZone::averageSeconds))
                .orElse(null);
    }

    public static long activeDays(AnalysisInput in) {
        return in.activities().stream().map(ActivitySample::date).distinct().count();
    }

    // ---------------------------------------------------------------------------------------------

    static String bucket(int hour) {
        if (hour >= 5 && hour < 12) return "morning";
        if (hour >= 12 && hour < 17) return "afternoon";
        if (hour >= 17) return "evening";
        return "night";
    }

    static String bucketRange(String bucket) {
        return switch (bucket) {
            case "morning" -> "05:00–12:00";
            case "afternoon" -> "12:00–17:00";
            case "evening" -> "17:00–24:00";
            default -> "00:00–05:00";
        };
    }

    private static Map<Long, List<ActivitySample>> byCategory(List<ActivitySample> activities) {
        return activities.stream().collect(Collectors.groupingBy(ActivitySample::categoryId));
    }

    private static Map<Long, Map<LocalDate, Long>> actualByCategoryAndDay(AnalysisInput in) {
        Map<Long, Map<LocalDate, Long>> m = new HashMap<>();
        in.activities().forEach(a -> m.computeIfAbsent(a.categoryId(), k -> new HashMap<>()).merge(a.date(), a.seconds(), Long::sum));
        return m;
    }

    private static boolean isType(AnalysisInput in, Long categoryId, Productivity p) {
        CategoryInfo c = in.categories().get(categoryId);
        return c != null && c.productivity() == p;
    }

    private static String name(AnalysisInput in, Long categoryId) {
        CategoryInfo c = in.categories().get(categoryId);
        return c == null ? "this category" : c.name();
    }

    private static String oneDecimal(double v) {
        return String.valueOf(Math.round(v * 10) / 10.0);
    }

}
