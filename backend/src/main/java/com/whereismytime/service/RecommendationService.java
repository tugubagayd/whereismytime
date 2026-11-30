package com.whereismytime.service;

import com.whereismytime.dto.RecommendationOverview;
import com.whereismytime.dto.RecommendationOverview.Friction;
import com.whereismytime.dto.RecommendationOverview.HistoryItem;
import com.whereismytime.dto.RecommendationOverview.Insights;
import com.whereismytime.dto.RecommendationOverview.Item;
import com.whereismytime.dto.RecommendationOverview.Summary;
import com.whereismytime.dto.RecommendationOverview.TopCategory;
import com.whereismytime.entity.Category;
import com.whereismytime.entity.RecommendationFeedback;
import com.whereismytime.entity.RecommendationStatus;
import com.whereismytime.entity.User;
import com.whereismytime.exception.ResourceNotFoundException;
import com.whereismytime.recommendation.AnalysisInput;
import com.whereismytime.recommendation.AnalysisInput.ActivitySample;
import com.whereismytime.recommendation.AnalysisInput.CategoryInfo;
import com.whereismytime.recommendation.AnalysisInput.TaskSample;
import com.whereismytime.recommendation.Recommendation;
import com.whereismytime.recommendation.RecommendationEngine;
import com.whereismytime.repository.ActivityRepository;
import com.whereismytime.repository.CategoryRepository;
import com.whereismytime.repository.PlannedTaskRepository;
import com.whereismytime.repository.RecommendationFeedbackRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@Transactional
public class RecommendationService {

    /** Analysis window: the last 4 weeks including today. */
    static final int WINDOW_DAYS = 28;
    static final int PLAN_ADHERENCE_GOAL = 80;

    private final RecommendationEngine engine;
    private final ActivityRepository activityRepository;
    private final PlannedTaskRepository taskRepository;
    private final CategoryRepository categoryRepository;
    private final RecommendationFeedbackRepository feedbackRepository;
    private final UserService userService;
    private final Clock clock;

    public RecommendationService(RecommendationEngine engine, ActivityRepository activityRepository,
                                 PlannedTaskRepository taskRepository,
                                 CategoryRepository categoryRepository, RecommendationFeedbackRepository feedbackRepository,
                                 UserService userService, Clock clock) {
        this.engine = engine;
        this.activityRepository = activityRepository;
        this.taskRepository = taskRepository;
        this.categoryRepository = categoryRepository;
        this.feedbackRepository = feedbackRepository;
        this.userService = userService;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public RecommendationOverview overview(Long userId) {
        User user = userService.requireUser(userId);
        AnalysisInput input = input(user);
        List<Recommendation> all = engine.evaluate(input);
        List<RecommendationFeedback> feedback = feedbackRepository.findByUserIdOrderByUpdatedAtDesc(userId);
        Map<String, RecommendationFeedback> byKey = feedback.stream()
                .collect(Collectors.toMap(RecommendationFeedback::getRuleKey, Function.identity()));

        // Active = generated now and not hidden by the user.
        List<Item> active = all.stream()
                .filter(r -> {
                    RecommendationFeedback f = byKey.get(r.key());
                    return f == null || f.getStatus() == RecommendationStatus.ACCEPTED;
                })
                .map(r -> new Item(r, byKey.containsKey(r.key()) ? "ACCEPTED" : "NEW"))
                .toList();

        int accepted = count(feedback, RecommendationStatus.ACCEPTED);
        int dismissed = count(feedback, RecommendationStatus.DISMISSED);
        long potential = active.stream().map(i -> i.recommendation().benefitSecondsPerWeek())
                .filter(b -> b != null).mapToLong(Long::longValue).sum();

        List<TaskSample> pastTasks = input.tasks().stream().filter(t -> t.date().isBefore(input.today())).toList();
        Double adherence = pastTasks.isEmpty() ? null
                : round1(pastTasks.stream().filter(t -> "COMPLETED".equals(t.status())).count() * 100.0 / pastTasks.size());

        Summary summary = new Summary(active.size(), (int) active.stream().filter(i -> i.status().equals("NEW")).count(),
                accepted, dismissed, potential, adherence, PLAN_ADHERENCE_GOAL, pastTasks.size());

        List<HistoryItem> history = feedback.stream().limit(30)
                .map(f -> new HistoryItem(f.getRuleKey(), f.getTitle(), f.getStatus().name(), f.getUpdatedAt()))
                .toList();

        int activeDays = (int) RecommendationEngine.activeDays(input);
        return new RecommendationOverview(input.from(), input.today(), input.activities().size(), activeDays,
                activeDays >= RecommendationEngine.MIN_ACTIVE_DAYS, RecommendationEngine.MIN_ACTIVE_DAYS,
                summary, active, insights(input, colors(userId)), history);
    }

    /** Apply (ACCEPTED), hide (DISMISSED) or undo (NEW) a decision about a recommendation. */
    public RecommendationOverview setStatus(Long userId, String key, String status) {
        User user = userService.requireUser(userId);
        var existing = feedbackRepository.findByUserIdAndRuleKey(userId, key);
        if ("NEW".equals(status)) {
            existing.ifPresent(feedbackRepository::delete);
            feedbackRepository.flush();
            return overview(userId);
        }
        String title = engine.evaluate(input(user)).stream().filter(r -> r.key().equals(key)).findFirst()
                .map(Recommendation::title)
                .or(() -> existing.map(RecommendationFeedback::getTitle))
                .orElseThrow(() -> new ResourceNotFoundException("Recommendation not found"));
        RecommendationStatus s = RecommendationStatus.valueOf(status);
        if (existing.isPresent()) {
            existing.get().setStatus(s);
            existing.get().setTitle(title);
        } else {
            feedbackRepository.save(new RecommendationFeedback(user, key, title, s));
        }
        feedbackRepository.flush();
        return overview(userId);
    }

    private AnalysisInput input(User user) {
        ZoneId zone = user.zoneId();
        LocalDate today = LocalDate.now(clock.withZone(zone));
        LocalDate from = today.minusDays(WINDOW_DAYS - 1);
        Map<Long, CategoryInfo> categories = categoryRepository.findByUserIdOrderByArchivedAscNameAsc(user.getId()).stream()
                .collect(Collectors.toMap(Category::getId, c -> new CategoryInfo(c.getId(), c.getName(), c.getProductivity())));
        List<ActivitySample> activities = activityRepository.findCompletedInRange(user.getId(), from, today).stream()
                .map(a -> new ActivitySample(a.getCategory().getId(), a.getActivityDate(),
                        a.getStartTime().atZone(zone).toLocalDateTime(), a.getEndTime().atZone(zone).toLocalDateTime(),
                        a.getDurationSeconds(),
                        a.getPlannedTask() == null ? null : a.getPlannedTask().plannedSeconds()))
                .toList();
        // Postponed tasks live in the future, so look ahead as well.
        List<TaskSample> tasks = taskRepository.findInRange(user.getId(), from, today.plusDays(90)).stream()
                .map(t -> new TaskSample(t.getId(), t.getTitle(), t.getCategory().getId(), t.getPlan().getPlanDate(),
                        t.plannedSeconds(), t.getStatus().name(), t.getPostponedCount()))
                .toList();
        return new AnalysisInput(from, today, categories, activities, tasks);
    }

    private Insights insights(AnalysisInput in, Map<Long, String> colors) {
        Map<Long, Long> perCategory = new HashMap<>();
        in.activities().forEach(a -> perCategory.merge(a.categoryId(), a.seconds(), Long::sum));
        long total = perCategory.values().stream().mapToLong(Long::longValue).sum();
        TopCategory top = perCategory.entrySet().stream().max(Map.Entry.comparingByValue())
                .map(e -> {
                    CategoryInfo c = in.categories().get(e.getKey());
                    String color = colors.getOrDefault(e.getKey(), "#94a3b8");
                    return new TopCategory(c == null ? "Unknown" : c.name(), color, e.getValue(), round1(e.getValue() * 100.0 / total));
                }).orElse(null);
        Friction friction = in.tasks().stream().filter(t -> t.postponedCount() > 0)
                .max(Comparator.comparingInt(TaskSample::postponedCount))
                .map(t -> new Friction(t.title(), t.postponedCount())).orElse(null);
        return new Insights(top, engine.peakZone(in), friction);
    }

    private Map<Long, String> colors(Long userId) {
        return categoryRepository.findByUserIdOrderByArchivedAscNameAsc(userId).stream()
                .collect(Collectors.toMap(Category::getId, Category::getColor));
    }

    private static int count(List<RecommendationFeedback> list, RecommendationStatus s) {
        return (int) list.stream().filter(f -> f.getStatus() == s).count();
    }

    private static double round1(double v) {
        return Math.round(v * 10.0) / 10.0;
    }
}
