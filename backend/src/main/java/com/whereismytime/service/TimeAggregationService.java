package com.whereismytime.service;

import com.whereismytime.entity.Activity;
import com.whereismytime.entity.Category;
import com.whereismytime.entity.PlannedTask;
import com.whereismytime.entity.Productivity;
import com.whereismytime.entity.User;
import com.whereismytime.repository.ActivityRepository;
import com.whereismytime.repository.CategoryRepository;
import com.whereismytime.repository.projection.DayCategoryTotal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Duration;
import java.time.LocalDate;
import java.util.Collection;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Shared building blocks for every report, so that dashboard, plan-vs-reality and analytics count time
 * identically: (day -> category -> seconds) maps for actual and planned time.
 */
@Service
@Transactional(readOnly = true)
public class TimeAggregationService {

    private final ActivityRepository activityRepository;
    private final CategoryRepository categoryRepository;
    private final Clock clock;

    public TimeAggregationService(ActivityRepository activityRepository, CategoryRepository categoryRepository,
                                  Clock clock) {
        this.activityRepository = activityRepository;
        this.categoryRepository = categoryRepository;
        this.clock = clock;
    }

    public LocalDate today(User user) {
        return LocalDate.now(clock.withZone(user.zoneId()));
    }

    public Map<Long, Category> categories(Long userId) {
        return categoryRepository.findByUserIdOrderByArchivedAscNameAsc(userId).stream()
                .collect(Collectors.toMap(Category::getId, Function.identity()));
    }

    public Optional<Activity> runningTimer(Long userId) {
        return activityRepository.findFirstByUserIdAndEndTimeIsNull(userId);
    }

    /** Actual seconds per day and category, including the live part of a running timer. */
    public Map<LocalDate, Map<Long, Long>> actual(Long userId, LocalDate from, LocalDate to, Long categoryId) {
        Map<LocalDate, Map<Long, Long>> totals = new HashMap<>();
        for (DayCategoryTotal t : activityRepository.sumByDayAndCategory(userId, from, to)) {
            if (categoryId == null || categoryId.equals(t.categoryId())) {
                totals.computeIfAbsent(t.date(), d -> new HashMap<>()).merge(t.categoryId(), t.seconds(), Long::sum);
            }
        }
        runningTimer(userId).ifPresent(a -> {
            boolean inRange = !a.getActivityDate().isBefore(from) && !a.getActivityDate().isAfter(to);
            if (inRange && (categoryId == null || categoryId.equals(a.getCategory().getId()))) {
                long live = Math.max(0, Duration.between(a.getStartTime(), clock.instant()).getSeconds());
                totals.computeIfAbsent(a.getActivityDate(), d -> new HashMap<>())
                        .merge(a.getCategory().getId(), live, Long::sum);
            }
        });
        return totals;
    }

    /** Planned seconds per day and category for the given tasks. */
    public Map<LocalDate, Map<Long, Long>> planned(Collection<PlannedTask> tasks) {
        Map<LocalDate, Map<Long, Long>> totals = new HashMap<>();
        for (PlannedTask t : tasks) {
            totals.computeIfAbsent(t.getPlan().getPlanDate(), d -> new HashMap<>())
                    .merge(t.getCategory().getId(), t.plannedSeconds(), Long::sum);
        }
        return totals;
    }

    public static long sum(Map<Long, Long> byCategory) {
        return byCategory == null ? 0 : byCategory.values().stream().mapToLong(Long::longValue).sum();
    }

    public static long productive(Map<Long, Long> byCategory, Map<Long, Category> categories) {
        if (byCategory == null) {
            return 0;
        }
        return byCategory.entrySet().stream()
                .filter(e -> {
                    Category c = categories.get(e.getKey());
                    return c != null && c.getProductivity() == Productivity.PRODUCTIVE;
                })
                .mapToLong(Map.Entry::getValue).sum();
    }

    public static double round1(double v) {
        return Math.round(v * 10.0) / 10.0;
    }
}
