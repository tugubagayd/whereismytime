package com.whereismytime.service;

import com.whereismytime.dto.NotificationDtos.NotificationList;
import com.whereismytime.dto.NotificationDtos.NotificationResponse;
import com.whereismytime.entity.FocusSessionType;
import com.whereismytime.entity.FocusStatus;
import com.whereismytime.entity.Notification;
import com.whereismytime.entity.PlannedTask;
import com.whereismytime.entity.TaskStatus;
import com.whereismytime.entity.User;
import com.whereismytime.exception.ResourceNotFoundException;
import com.whereismytime.recommendation.Recommendation;
import com.whereismytime.repository.FocusSessionRepository;
import com.whereismytime.repository.NotificationRepository;
import com.whereismytime.repository.PlannedTaskRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDate;
import java.util.List;

/**
 * Notifications for the header bell. There is no scheduler: when the user opens the bell, three simple
 * sources are checked and new notifications are stored once (the dedupe key prevents duplicates):
 * <ol>
 *   <li>focus sessions completed today or yesterday,</li>
 *   <li>planned tasks left open yesterday,</li>
 *   <li>high-priority recommendations the user has not decided on yet.</li>
 * </ol>
 */
@Service
@Transactional
public class NotificationService {

    static final int LIST_SIZE = 20;

    private final NotificationRepository repository;
    private final FocusSessionRepository focusRepository;
    private final PlannedTaskRepository taskRepository;
    private final RecommendationService recommendationService;
    private final FocusService focusService;
    private final UserService userService;
    private final Clock clock;

    public NotificationService(NotificationRepository repository, FocusSessionRepository focusRepository,
                               PlannedTaskRepository taskRepository, RecommendationService recommendationService,
                               FocusService focusService, UserService userService, Clock clock) {
        this.focusService = focusService;
        this.repository = repository;
        this.focusRepository = focusRepository;
        this.taskRepository = taskRepository;
        this.recommendationService = recommendationService;
        this.userService = userService;
        this.clock = clock;
    }

    public NotificationList list(Long userId) {
        generate(userService.requireUser(userId));
        List<NotificationResponse> items = repository
                .findByUserIdOrderByCreatedAtDescIdDesc(userId, PageRequest.of(0, LIST_SIZE)).stream()
                .map(n -> new NotificationResponse(n.getId(), n.getType(), n.getTitle(), n.getMessage(), n.getLink(),
                        n.isRead(), n.getCreatedAt()))
                .toList();
        return new NotificationList(repository.countByUserIdAndReadFalse(userId), items);
    }

    public void markRead(Long userId, Long id) {
        repository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found"))
                .markRead();
    }

    public void markAllRead(Long userId) {
        repository.markAllRead(userId);
    }

    private void generate(User user) {
        LocalDate today = LocalDate.now(clock.withZone(user.zoneId()));
        focusService.finishExpired(user.getId()); // a session left running may have ended meanwhile

        focusRepository.findByUserIdAndSessionTypeAndSessionDateBetween(user.getId(), FocusSessionType.FOCUS, today.minusDays(1), today)
                .stream().filter(f -> f.getStatus() == FocusStatus.COMPLETED)
                .forEach(f -> create(user, "FOCUS_COMPLETED", "Focus session completed",
                        (f.getTitle() != null ? "\"" + f.getTitle() + "\": " : "") + Math.round(f.getFocusedSeconds() / 60.0)
                                + " minutes of focus. Time for a break.",
                        "/focus", "FOCUS:" + f.getId()));

        LocalDate yesterday = today.minusDays(1);
        List<PlannedTask> open = taskRepository.findInRange(user.getId(), yesterday, yesterday).stream()
                .filter(t -> t.getStatus() == TaskStatus.PLANNED).toList();
        if (!open.isEmpty()) {
            create(user, "OPEN_TASKS", open.size() == 1 ? "1 task left open yesterday" : open.size() + " tasks left open yesterday",
                    "Move them to today or skip them in the Daily Planner.", "/planner", "OPEN_TASKS:" + yesterday);
        }

        recommendationService.overview(user.getId()).recommendations().stream()
                .filter(i -> i.status().equals("NEW") && i.recommendation().priority() == Recommendation.Priority.HIGH)
                .forEach(i -> create(user, "RECOMMENDATION", "New recommendation", i.recommendation().title(),
                        "/recommendations", "RECO:" + i.recommendation().key()));
    }

    private void create(User user, String type, String title, String message, String link, String key) {
        if (!repository.existsByUserIdAndDedupeKey(user.getId(), key)) {
            repository.save(new Notification(user, type, title, message, link, key));
        }
    }
}
