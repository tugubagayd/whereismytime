package com.whereismytime.service;

import com.whereismytime.dto.CategoryShare;
import com.whereismytime.dto.DashboardResponse;
import com.whereismytime.dto.DashboardResponse.DayTotal;
import com.whereismytime.dto.DashboardResponse.PlanToday;
import com.whereismytime.dto.DashboardResponse.WeekSummary;
import com.whereismytime.dto.PlanVsActualResponse;
import com.whereismytime.entity.Category;
import com.whereismytime.entity.User;
import com.whereismytime.mapper.ActivityMapper;
import com.whereismytime.repository.ActivityRepository;
import com.whereismytime.util.DateRanges;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;

import static com.whereismytime.service.TimeAggregationService.productive;
import static com.whereismytime.service.TimeAggregationService.round1;
import static com.whereismytime.service.TimeAggregationService.sum;

@Service
@Transactional(readOnly = true)
public class DashboardService {

    private final ActivityRepository activityRepository;
    private final TimeAggregationService aggregation;
    private final PlanAnalysisService planAnalysisService;
    private final UserService userService;
    private final ActivityMapper activityMapper;
    private final FocusService focusService;

    public DashboardService(ActivityRepository activityRepository, TimeAggregationService aggregation,
                            PlanAnalysisService planAnalysisService, UserService userService,
                            ActivityMapper activityMapper, FocusService focusService) {
        this.focusService = focusService;
        this.activityRepository = activityRepository;
        this.aggregation = aggregation;
        this.planAnalysisService = planAnalysisService;
        this.userService = userService;
        this.activityMapper = activityMapper;
    }

    public DashboardResponse summary(Long userId, LocalDate requestedDate) {
        User user = userService.requireUser(userId);
        LocalDate today = aggregation.today(user);
        LocalDate date = requestedDate == null ? today : requestedDate;

        LocalDate weekStart = DateRanges.weekStart(date);
        LocalDate weekEnd = DateRanges.weekEnd(date);
        LocalDate rangeFrom = date.minusDays(6).isBefore(weekStart.minusWeeks(1))
                ? date.minusDays(6) : weekStart.minusWeeks(1);

        Map<Long, Category> categories = aggregation.categories(userId);
        Map<LocalDate, Map<Long, Long>> totals = aggregation.actual(userId, rangeFrom, weekEnd, null);

        Map<Long, Long> dayTotals = totals.getOrDefault(date, Map.of());
        long total = sum(dayTotals);
        long productiveSeconds = productive(dayTotals, categories);

        List<CategoryShare> breakdown = dayTotals.entrySet().stream()
                .filter(e -> e.getValue() > 0)
                .map(e -> AnalyticsService.share(categories.get(e.getKey()), e.getKey(), e.getValue(), total))
                .sorted(Comparator.comparingLong(CategoryShare::seconds).reversed())
                .toList();

        List<DayTotal> last7 = new ArrayList<>();
        for (LocalDate d = date.minusDays(6); !d.isAfter(date); d = d.plusDays(1)) {
            Map<Long, Long> m = totals.get(d);
            last7.add(new DayTotal(d, sum(m), productive(m, categories)));
        }

        int goal = user.getDailyGoalMinutes();
        double goalPercent = goal == 0 ? 0 : round1(productiveSeconds * 100.0 / (goal * 60.0));

        PlanVsActualResponse plan = planAnalysisService.analyse(userId, date, date);
        PlanToday planToday = new PlanToday(plan.summary().plannedSeconds(), plan.summary().dueSeconds(),
                plan.summary().tasksTotal(), plan.summary().tasksCompleted(), plan.categories());

        return new DashboardResponse(date, user.getTimezone(), total, productiveSeconds, goal, goalPercent,
                activityRepository.countInRange(userId, date, date),
                breakdown.isEmpty() ? null : breakdown.getFirst(),
                breakdown, last7,
                weekSummary(totals, weekStart, weekEnd, today),
                aggregation.runningTimer(userId).map(activityMapper::toResponse).orElse(null),
                planToday,
                focusService.focusSecondsOn(userId, date));
    }

    private WeekSummary weekSummary(Map<LocalDate, Map<Long, Long>> totals, LocalDate weekStart,
                                    LocalDate weekEnd, LocalDate today) {
        // Days without records still count: the average is per elapsed calendar day, not per active day.
        int daysElapsed;
        if (today.isBefore(weekStart)) {
            daysElapsed = 0;
        } else if (today.isAfter(weekEnd)) {
            daysElapsed = 7;
        } else {
            daysElapsed = (int) ChronoUnit.DAYS.between(weekStart, today) + 1;
        }
        long week = 0;
        long previous = 0;
        long previousToDate = 0;
        int activeDays = 0;
        for (int i = 0; i < 7; i++) {
            long day = sum(totals.get(weekStart.plusDays(i)));
            week += day;
            if (day > 0) {
                activeDays++;
            }
            long previousDay = sum(totals.get(weekStart.minusWeeks(1).plusDays(i)));
            previous += previousDay;
            // Same elapsed days of the previous week, so a partial week is never compared with a full one.
            if (i < daysElapsed) {
                previousToDate += previousDay;
            }
        }
        long average = daysElapsed == 0 ? 0 : week / daysElapsed;
        return new WeekSummary(weekStart, weekEnd, week, previous, previousToDate, average, activeDays, daysElapsed);
    }
}
