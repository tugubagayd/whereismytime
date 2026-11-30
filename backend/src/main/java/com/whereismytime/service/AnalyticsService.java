package com.whereismytime.service;

import com.whereismytime.dto.AnalyticsSummaryResponse;
import com.whereismytime.dto.AnalyticsSummaryResponse.DailyPoint;
import com.whereismytime.dto.AnalyticsSummaryResponse.PostponedTask;
import com.whereismytime.dto.AnalyticsSummaryResponse.ProductiveDay;
import com.whereismytime.dto.AnalyticsSummaryResponse.ProductiveDays;
import com.whereismytime.dto.AnalyticsSummaryResponse.Totals;
import com.whereismytime.dto.AnalyticsSummaryResponse.WeekdayPoint;
import com.whereismytime.dto.CategoryShare;
import com.whereismytime.dto.TrendResponse;
import com.whereismytime.dto.TrendResponse.Comparison;
import com.whereismytime.dto.TrendResponse.Granularity;
import com.whereismytime.dto.TrendResponse.Period;
import com.whereismytime.entity.Category;
import com.whereismytime.entity.PlannedTask;
import com.whereismytime.entity.Productivity;
import com.whereismytime.entity.TaskStatus;
import com.whereismytime.entity.User;
import com.whereismytime.exception.BadRequestException;
import com.whereismytime.repository.PlannedTaskRepository;
import com.whereismytime.util.DateRanges;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static com.whereismytime.service.TimeAggregationService.productive;
import static com.whereismytime.service.TimeAggregationService.round1;
import static com.whereismytime.service.TimeAggregationService.sum;

@Service
@Transactional(readOnly = true)
public class AnalyticsService {

    static final int MAX_RANGE_DAYS = 366;
    static final int MAX_PERIODS = 24;

    private final TimeAggregationService aggregation;
    private final PlannedTaskRepository taskRepository;
    private final UserService userService;

    public AnalyticsService(TimeAggregationService aggregation, PlannedTaskRepository taskRepository,
                            UserService userService) {
        this.aggregation = aggregation;
        this.taskRepository = taskRepository;
        this.userService = userService;
    }

    public AnalyticsSummaryResponse summary(Long userId, LocalDate from, LocalDate to, Long categoryId) {
        User user = userService.requireUser(userId);
        LocalDate today = aggregation.today(user);
        LocalDate end = to == null ? today : to;
        LocalDate start = from == null ? end.minusDays(29) : from;
        validateRange(start, end);
        Map<Long, Category> categories = aggregation.categories(userId);
        if (categoryId != null && !categories.containsKey(categoryId)) {
            throw new BadRequestException("Unknown category");
        }

        Map<LocalDate, Map<Long, Long>> actual = aggregation.actual(userId, start, end, categoryId);
        List<PlannedTask> tasks = filter(taskRepository.findInRange(userId, start, end), categoryId);
        Map<LocalDate, Map<Long, Long>> planned = aggregation.planned(tasks);

        // Daily series: every calendar day is present, days without records are zero.
        List<DailyPoint> daily = new ArrayList<>();
        Map<DayOfWeek, long[]> weekday = new EnumMap<>(DayOfWeek.class); // [occurrences, seconds, productive]
        Map<Long, Long> byCategory = new HashMap<>();
        long tracked = 0, productiveTotal = 0, plannedTotal = 0;
        int elapsed = 0, active = 0;
        int goalMinutes = user.getDailyGoalMinutes();
        int goalMet = 0;
        List<ProductiveDay> productiveDays = new ArrayList<>();

        for (LocalDate d = start; !d.isAfter(end); d = d.plusDays(1)) {
            Map<Long, Long> day = actual.getOrDefault(d, Map.of());
            long secs = sum(day);
            long prod = productive(day, categories);
            long plan = sum(planned.get(d));
            daily.add(new DailyPoint(d, secs, prod, plan));
            tracked += secs;
            productiveTotal += prod;
            plannedTotal += plan;
            day.forEach((cat, s) -> byCategory.merge(cat, s, Long::sum));
            if (d.isAfter(today)) {
                continue; // future days do not dilute averages
            }
            elapsed++;
            if (secs > 0) {
                active++;
            }
            long[] w = weekday.computeIfAbsent(d.getDayOfWeek(), k -> new long[3]);
            w[0]++;
            w[1] += secs;
            w[2] += prod;
            if (goalMinutes > 0) {
                double pct = prod * 100.0 / (goalMinutes * 60.0);
                if (pct >= 100) {
                    goalMet++;
                }
                if (prod > 0) {
                    productiveDays.add(new ProductiveDay(d, prod, round1(pct)));
                }
            }
        }

        List<WeekdayPoint> weekdays = new ArrayList<>();
        for (DayOfWeek dow : DayOfWeek.values()) {
            long[] w = weekday.get(dow);
            if (w == null) {
                weekdays.add(new WeekdayPoint(dow, 0, 0, 0));
            } else {
                weekdays.add(new WeekdayPoint(dow, (int) w[0], w[1] / w[0], w[2] / w[0]));
            }
        }

        final long total = tracked;
        List<CategoryShare> shares = byCategory.entrySet().stream()
                .filter(e -> e.getValue() > 0)
                .map(e -> share(categories.get(e.getKey()), e.getKey(), e.getValue(), total))
                .sorted(Comparator.comparingLong(CategoryShare::seconds).reversed())
                .toList();

        List<ProductiveDay> top = productiveDays.stream()
                .sorted(Comparator.comparingLong(ProductiveDay::productiveSeconds).reversed()
                        .thenComparing(ProductiveDay::date))
                .limit(5)
                .toList();

        // Postponed tasks usually sit in the future (that is where they were moved to), so look one year
        // beyond the end of the range for tasks that belong to it.
        List<PlannedTask> postponedCandidates = filter(
                taskRepository.findInRange(userId, start, end.plusYears(1)), categoryId);
        List<PostponedTask> postponed = postponedCandidates.stream()
                .filter(t -> t.getPostponedCount() > 0)
                .sorted(Comparator.comparingInt(PlannedTask::getPostponedCount).reversed()
                        .thenComparing(PlannedTask::getTitle))
                .limit(5)
                .map(t -> new PostponedTask(t.getId(), t.getTitle(), t.getCategory().getName(),
                        t.getCategory().getColor(), t.getPostponedCount(), t.getPlan().getPlanDate(),
                        t.getStatus().name()))
                .toList();

        Totals totals = new Totals(tracked, productiveTotal, plannedTotal,
                (int) ChronoUnit.DAYS.between(start, end) + 1, elapsed, active, elapsed == 0 ? 0 : tracked / elapsed);
        return new AnalyticsSummaryResponse(start, end, categoryId, totals, shares, daily, weekdays,
                new ProductiveDays(goalMinutes, elapsed, goalMet, top), postponed);
    }

    public TrendResponse trends(Long userId, Granularity granularity, Integer requestedPeriods, Long categoryId) {
        User user = userService.requireUser(userId);
        LocalDate today = aggregation.today(user);
        int periods = requestedPeriods == null ? (granularity == Granularity.WEEK ? 8 : 6) : requestedPeriods;
        if (periods < 2 || periods > MAX_PERIODS) {
            throw new BadRequestException("periods must be between 2 and " + MAX_PERIODS);
        }
        Map<Long, Category> categories = aggregation.categories(userId);

        List<LocalDate[]> bounds = new ArrayList<>();
        for (int i = periods - 1; i >= 0; i--) {
            LocalDate anchor = granularity == Granularity.WEEK ? today.minusWeeks(i) : today.minusMonths(i);
            bounds.add(granularity == Granularity.WEEK
                    ? new LocalDate[]{DateRanges.weekStart(anchor), DateRanges.weekEnd(anchor)}
                    : new LocalDate[]{DateRanges.monthStart(anchor), DateRanges.monthEnd(anchor)});
        }
        LocalDate from = bounds.getFirst()[0];
        LocalDate to = bounds.getLast()[1];

        Map<LocalDate, Map<Long, Long>> actual = aggregation.actual(userId, from, to, categoryId);
        List<PlannedTask> tasks = filter(taskRepository.findInRange(userId, from, to), categoryId);

        List<Period> result = new ArrayList<>();
        for (LocalDate[] b : bounds) {
            long tracked = 0, prod = 0, planned = 0, plannedElapsed = 0;
            int elapsed = 0;
            for (LocalDate d = b[0]; !d.isAfter(b[1]); d = d.plusDays(1)) {
                Map<Long, Long> day = actual.get(d);
                tracked += sum(day);
                prod += productive(day, categories);
                if (!d.isAfter(today)) {
                    elapsed++;
                }
            }
            int tasksPlanned = 0, tasksCompleted = 0;
            for (PlannedTask t : tasks) {
                LocalDate d = t.getPlan().getPlanDate();
                if (!d.isBefore(b[0]) && !d.isAfter(b[1])) {
                    tasksPlanned++;
                    planned += t.plannedSeconds();
                    if (!d.isAfter(today)) {
                        plannedElapsed += t.plannedSeconds();
                    }
                    if (t.getStatus() == TaskStatus.COMPLETED) {
                        tasksCompleted++;
                    }
                }
            }
            result.add(new Period(b[0], b[1], tracked, prod, planned, plannedElapsed, tasksPlanned, tasksCompleted, elapsed,
                    elapsed == 0 ? 0 : tracked / elapsed, b[1].isBefore(today)));
        }

        Period current = result.getLast();
        Period previous = result.get(result.size() - 2);
        Double change = previous.averageDailySeconds() == 0 ? null
                : round1((current.averageDailySeconds() - previous.averageDailySeconds()) * 100.0
                / previous.averageDailySeconds());
        Comparison comparison = new Comparison(current.averageDailySeconds(), previous.averageDailySeconds(), change,
                current.daysElapsed() == 0 ? 0 : current.productiveSeconds() / current.daysElapsed(),
                previous.daysElapsed() == 0 ? 0 : previous.productiveSeconds() / previous.daysElapsed());
        return new TrendResponse(granularity, categoryId, result, comparison);
    }

    private static List<PlannedTask> filter(List<PlannedTask> tasks, Long categoryId) {
        return categoryId == null ? tasks
                : tasks.stream().filter(t -> categoryId.equals(t.getCategory().getId())).toList();
    }

    private static void validateRange(LocalDate from, LocalDate to) {
        if (from.isAfter(to)) {
            throw new BadRequestException("'from' must not be after 'to'");
        }
        if (ChronoUnit.DAYS.between(from, to) >= MAX_RANGE_DAYS) {
            throw new BadRequestException("The range can span at most " + MAX_RANGE_DAYS + " days");
        }
    }

    static CategoryShare share(Category c, Long id, long seconds, long total) {
        double percent = total == 0 ? 0 : round1(seconds * 100.0 / total);
        if (c == null) {
            return new CategoryShare(id, "Unknown", "#94a3b8", Productivity.NEUTRAL, seconds, percent);
        }
        return new CategoryShare(id, c.getName(), c.getColor(), c.getProductivity(), seconds, percent);
    }
}
