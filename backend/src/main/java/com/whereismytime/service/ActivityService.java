package com.whereismytime.service;

import com.whereismytime.dto.ActivityRequest;
import com.whereismytime.dto.ActivityResponse;
import com.whereismytime.dto.PageResponse;
import com.whereismytime.dto.TimerStartRequest;
import com.whereismytime.entity.Activity;
import com.whereismytime.entity.Category;
import com.whereismytime.entity.User;
import com.whereismytime.exception.BadRequestException;
import com.whereismytime.exception.ConflictException;
import com.whereismytime.exception.ResourceNotFoundException;
import com.whereismytime.mapper.ActivityMapper;
import com.whereismytime.repository.ActivityRepository;
import com.whereismytime.repository.PlannedTaskRepository;
import com.whereismytime.entity.PlannedTask;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.Optional;

import static com.whereismytime.repository.ActivitySpecifications.dateFrom;
import static com.whereismytime.repository.ActivitySpecifications.dateTo;
import static com.whereismytime.repository.ActivitySpecifications.inCategory;
import static com.whereismytime.repository.ActivitySpecifications.nameContains;
import static com.whereismytime.repository.ActivitySpecifications.ownedBy;

@Service
@Transactional
public class ActivityService {

    static final Duration MAX_MANUAL_DURATION = Duration.ofHours(24);
    /** Tolerance for small clock differences between browser and server. */
    static final Duration FUTURE_TOLERANCE = Duration.ofMinutes(1);
    private static final long NO_ID = -1L;
    private static final String TIMER_RUNNING = "A timer is already running. Stop it before starting a new one.";

    private final ActivityRepository activityRepository;
    private final CategoryService categoryService;
    private final UserService userService;
    private final ActivityMapper mapper;
    private final Clock clock;
    private final PlannedTaskRepository taskRepository;

    public ActivityService(ActivityRepository activityRepository, CategoryService categoryService,
                           UserService userService, ActivityMapper mapper, Clock clock,
                           PlannedTaskRepository taskRepository) {
        this.taskRepository = taskRepository;
        this.activityRepository = activityRepository;
        this.categoryService = categoryService;
        this.userService = userService;
        this.mapper = mapper;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public PageResponse<ActivityResponse> list(Long userId, LocalDate from, LocalDate to, Long categoryId,
                                               String query, int page, int size) {
        if (from != null && to != null && from.isAfter(to)) {
            throw new BadRequestException("'from' must not be after 'to'");
        }
        Specification<Activity> spec = Specification.allOf(
                ownedBy(userId), dateFrom(from), dateTo(to), inCategory(categoryId), nameContains(query));
        var pageable = PageRequest.of(Math.max(page, 0), Math.clamp(size, 1, 100),
                Sort.by(Sort.Direction.DESC, "startTime"));
        return PageResponse.of(activityRepository.findAll(spec, pageable), mapper::toResponse);
    }

    @Transactional(readOnly = true)
    public ActivityResponse get(Long userId, Long id) {
        return mapper.toResponse(requireOwned(userId, id));
    }

    public ActivityResponse create(Long userId, ActivityRequest request) {
        if (request.endTime() == null) {
            throw new BadRequestException("End time is required. Use the timer to record an ongoing activity.");
        }
        User user = userService.requireUser(userId);
        Category category = categoryService.requireUsable(userId, request.categoryId());
        Instant start = truncate(request.startTime());
        Instant end = truncate(request.endTime());
        validateClosedInterval(start, end);
        ensureNoOverlap(userId, NO_ID, start, end);

        Activity activity = new Activity();
        activity.setUser(user);
        apply(activity, request, category);
        activity.applyInterval(start, end);
        return mapper.toResponse(activityRepository.save(activity));
    }

    public ActivityResponse update(Long userId, Long id, ActivityRequest request) {
        Activity activity = requireOwned(userId, id);
        Category category = activity.getCategory().getId().equals(request.categoryId())
                ? activity.getCategory()
                : categoryService.requireUsable(userId, request.categoryId());
        Instant start = truncate(request.startTime());

        if (activity.isRunning()) {
            if (request.endTime() != null) {
                throw new BadRequestException("Stop the running timer instead of setting an end time");
            }
            if (start.isAfter(now())) {
                throw new BadRequestException("A running timer cannot start in the future");
            }
            ensureNoOverlap(userId, id, start, now());
            apply(activity, request, category);
            activity.applyInterval(start, null);
        } else {
            if (request.endTime() == null) {
                throw new BadRequestException("End time is required");
            }
            Instant end = truncate(request.endTime());
            validateClosedInterval(start, end);
            ensureNoOverlap(userId, id, start, end);
            apply(activity, request, category);
            activity.applyInterval(start, end);
        }
        return mapper.toResponse(activity);
    }

    public void delete(Long userId, Long id) {
        activityRepository.delete(requireOwned(userId, id));
    }

    @Transactional(readOnly = true)
    public Optional<ActivityResponse> currentTimer(Long userId) {
        return activityRepository.findFirstByUserIdAndEndTimeIsNull(userId).map(mapper::toResponse);
    }

    public ActivityResponse startTimer(Long userId, TimerStartRequest request) {
        if (activityRepository.findFirstByUserIdAndEndTimeIsNull(userId).isPresent()) {
            throw new ConflictException(TIMER_RUNNING);
        }
        Instant now = now();
        // A record may end slightly after "now" (1-second minimum of a just-stopped timer, or the clock-skew
        // tolerance of manual entries). Start right after it instead of rejecting the request.
        Instant start = activityRepository.findFirstByUserIdAndEndTimeAfterOrderByEndTimeDesc(userId, now)
                .map(Activity::getEndTime)
                .filter(end -> !end.isAfter(now.plus(FUTURE_TOLERANCE)))
                .orElse(now);
        ensureNoOverlap(userId, NO_ID, start, start.plusSeconds(1));
        User user = userService.requireUser(userId);
        Category category = categoryService.requireUsable(userId, request.categoryId());

        Activity activity = new Activity();
        activity.setUser(user);
        activity.setName(request.name().trim());
        activity.setDescription(blankToNull(request.description()));
        activity.setCategory(category);
        activity.setPlannedTask(resolveTask(userId, request.plannedTaskId()));
        activity.applyInterval(start, null);
        try {
            return mapper.toResponse(activityRepository.saveAndFlush(activity));
        } catch (DataIntegrityViolationException e) {
            // Two simultaneous start requests: the database's single-running-timer index rejected the second.
            throw new ConflictException(TIMER_RUNNING);
        }
    }

    public ActivityResponse stopTimer(Long userId) {
        Activity running = activityRepository.findFirstByUserIdAndEndTimeIsNull(userId)
                .orElseThrow(() -> new ConflictException("No timer is running"));
        Instant end = now();
        if (!end.isAfter(running.getStartTime())) {
            // Stopped within the same second it started: keep a valid, minimal 1-second record.
            end = running.getStartTime().plusSeconds(1);
        }
        running.applyInterval(running.getStartTime(), end);
        return mapper.toResponse(running);
    }

    private Activity requireOwned(Long userId, Long id) {
        return activityRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Activity not found"));
    }

    private void apply(Activity activity, ActivityRequest request, Category category) {
        activity.setName(request.name().trim());
        activity.setDescription(blankToNull(request.description()));
        activity.setCategory(category);
        activity.setPlannedTask(resolveTask(activity.getUser().getId(), request.plannedTaskId()));
    }

    /** Links may only point to the user's own tasks; foreign ids behave as "not found". */
    private PlannedTask resolveTask(Long userId, Long taskId) {
        if (taskId == null) {
            return null;
        }
        return taskRepository.findOwned(taskId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Planned task not found"));
    }

    private void validateClosedInterval(Instant start, Instant end) {
        if (!end.isAfter(start)) {
            throw new BadRequestException("End time must be after start time");
        }
        if (Duration.between(start, end).compareTo(MAX_MANUAL_DURATION) > 0) {
            throw new BadRequestException("An activity cannot be longer than 24 hours");
        }
        if (end.isAfter(now().plus(FUTURE_TOLERANCE))) {
            throw new BadRequestException("Activities cannot end in the future");
        }
    }

    private void ensureNoOverlap(Long userId, Long excludeId, Instant start, Instant end) {
        if (activityRepository.existsOverlap(userId, excludeId, start, end)) {
            throw new ConflictException("This time range overlaps another recorded activity");
        }
    }

    private Instant now() {
        return clock.instant().truncatedTo(ChronoUnit.SECONDS);
    }

    private static Instant truncate(Instant instant) {
        return instant.truncatedTo(ChronoUnit.SECONDS);
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
