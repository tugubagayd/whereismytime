package com.whereismytime.service;

import com.whereismytime.dto.DailyPlanResponse;
import com.whereismytime.dto.RescheduleRequest;
import com.whereismytime.dto.TaskRequest;
import com.whereismytime.dto.TaskResponse;
import com.whereismytime.entity.Category;
import com.whereismytime.entity.DailyPlan;
import com.whereismytime.entity.PlannedTask;
import com.whereismytime.entity.TaskStatus;
import com.whereismytime.entity.User;
import com.whereismytime.exception.BadRequestException;
import com.whereismytime.exception.ConflictException;
import com.whereismytime.exception.ResourceNotFoundException;
import com.whereismytime.mapper.TaskMapper;
import com.whereismytime.repository.ActivityRepository;
import com.whereismytime.repository.DailyPlanRepository;
import com.whereismytime.repository.PlannedTaskRepository;
import com.whereismytime.repository.projection.TaskActual;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@Transactional
public class PlannerService {

    private static final long NO_ID = -1L;

    private final PlannedTaskRepository taskRepository;
    private final DailyPlanRepository planRepository;
    private final ActivityRepository activityRepository;
    private final CategoryService categoryService;
    private final UserService userService;
    private final TaskMapper mapper;
    private final Clock clock;

    public PlannerService(PlannedTaskRepository taskRepository, DailyPlanRepository planRepository,
                          ActivityRepository activityRepository, CategoryService categoryService,
                          UserService userService, TaskMapper mapper, Clock clock) {
        this.taskRepository = taskRepository;
        this.planRepository = planRepository;
        this.activityRepository = activityRepository;
        this.categoryService = categoryService;
        this.userService = userService;
        this.mapper = mapper;
        this.clock = clock;
    }

    /** The plan of a day. Days without a stored plan return an empty plan (nothing is created). */
    @Transactional(readOnly = true)
    public DailyPlanResponse getPlan(Long userId, LocalDate date) {
        List<PlannedTask> tasks = taskRepository.findInRange(userId, date, date);
        String notes = planRepository.findByUserIdAndPlanDate(userId, date).map(DailyPlan::getNotes).orElse(null);
        Map<Long, Long> actuals = linkedActuals(userId, tasks);
        List<TaskResponse> responses = tasks.stream()
                .map(t -> mapper.toResponse(t, actuals.getOrDefault(t.getId(), 0L)))
                .toList();
        int minutes = tasks.stream().mapToInt(PlannedTask::getPlannedMinutes).sum();
        int completed = (int) tasks.stream().filter(t -> t.getStatus() == TaskStatus.COMPLETED).count();
        return new DailyPlanResponse(date, notes, responses, minutes, tasks.size(), completed);
    }

    public DailyPlanResponse updateNotes(Long userId, LocalDate date, String notes) {
        DailyPlan plan = getOrCreatePlan(userId, date);
        plan.setNotes(notes == null || notes.isBlank() ? null : notes.trim());
        return getPlan(userId, date);
    }

    public TaskResponse createTask(Long userId, LocalDate date, TaskRequest request) {
        Category category = categoryService.requireUsable(userId, request.categoryId());
        validateWindow(request.plannedStart(), request.plannedEnd());
        DailyPlan plan = getOrCreatePlan(userId, date);
        ensureNoOverlap(plan, NO_ID, request.plannedStart(), request.plannedEnd());

        PlannedTask task = new PlannedTask();
        task.setPlan(plan);
        apply(task, request, category);
        return mapper.toResponse(taskRepository.save(task), 0);
    }

    public TaskResponse updateTask(Long userId, Long id, TaskRequest request) {
        PlannedTask task = requireOwned(userId, id);
        Category category = task.getCategory().getId().equals(request.categoryId())
                ? task.getCategory()
                : categoryService.requireUsable(userId, request.categoryId());
        validateWindow(request.plannedStart(), request.plannedEnd());
        ensureNoOverlap(task.getPlan(), id, request.plannedStart(), request.plannedEnd());
        apply(task, request, category);
        return toResponse(userId, task);
    }

    public void deleteTask(Long userId, Long id) {
        taskRepository.delete(requireOwned(userId, id));
    }

    public TaskResponse setStatus(Long userId, Long id, TaskStatus status) {
        PlannedTask task = requireOwned(userId, id);
        if (task.getStatus() != status) {
            task.markStatus(status, clock.instant());
        }
        return toResponse(userId, task);
    }

    /**
     * Moves a task to another day. Moving it to a later day counts as a postponement, which feeds the
     * "most frequently postponed" analytics.
     */
    public TaskResponse reschedule(Long userId, Long id, RescheduleRequest request) {
        PlannedTask task = requireOwned(userId, id);
        if (task.getStatus() == TaskStatus.COMPLETED) {
            throw new BadRequestException("Completed tasks cannot be rescheduled");
        }
        User user = userService.requireUser(userId);
        LocalDate today = LocalDate.now(clock.withZone(user.zoneId()));
        LocalDate from = task.getPlan().getPlanDate();
        if (request.date().isBefore(today)) {
            throw new BadRequestException("A task cannot be rescheduled into the past");
        }
        if (request.date().equals(from)) {
            throw new BadRequestException("Choose a different day, or edit the task to change its time");
        }
        LocalTime start = request.plannedStart() != null ? request.plannedStart() : task.getPlannedStart();
        LocalTime end = request.plannedEnd() != null ? request.plannedEnd() : task.getPlannedEnd();
        validateWindow(start, end);

        DailyPlan target = getOrCreatePlan(userId, request.date());
        ensureNoOverlap(target, id, start, end);
        task.setPlan(target);
        task.setTimes(start, end);
        task.markStatus(TaskStatus.PLANNED, clock.instant());
        if (request.date().isAfter(from)) {
            task.incrementPostponed();
        }
        return toResponse(userId, task);
    }

    @Transactional(readOnly = true)
    public PlannedTask requireOwned(Long userId, Long id) {
        return taskRepository.findOwned(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Task not found"));
    }

    /** Completed activity seconds linked to each of the given tasks. */
    @Transactional(readOnly = true)
    public Map<Long, Long> linkedActuals(Long userId, Collection<PlannedTask> tasks) {
        if (tasks.isEmpty()) {
            return Map.of();
        }
        List<Long> ids = tasks.stream().map(PlannedTask::getId).toList();
        return activityRepository.sumByPlannedTask(userId, ids).stream()
                .collect(Collectors.toMap(TaskActual::taskId, TaskActual::seconds));
    }

    private TaskResponse toResponse(Long userId, PlannedTask task) {
        return mapper.toResponse(task, linkedActuals(userId, List.of(task)).getOrDefault(task.getId(), 0L));
    }

    private DailyPlan getOrCreatePlan(Long userId, LocalDate date) {
        return planRepository.findByUserIdAndPlanDate(userId, date)
                .orElseGet(() -> planRepository.save(new DailyPlan(userService.requireUser(userId), date)));
    }

    private void apply(PlannedTask task, TaskRequest request, Category category) {
        task.setTitle(request.title().trim());
        task.setDescription(request.description() == null || request.description().isBlank()
                ? null : request.description().trim());
        task.setCategory(category);
        task.setPriority(request.priority());
        task.setTimes(request.plannedStart(), request.plannedEnd());
    }

    private static void validateWindow(LocalTime start, LocalTime end) {
        if (!end.isAfter(start)) {
            throw new BadRequestException("Planned end must be after planned start (tasks cannot cross midnight)");
        }
        if (start.getSecond() != 0 || end.getSecond() != 0) {
            throw new BadRequestException("Planned times must be whole minutes");
        }
    }

    private void ensureNoOverlap(DailyPlan plan, Long excludeId, LocalTime start, LocalTime end) {
        if (plan.getId() != null && taskRepository.existsOverlap(plan.getId(), excludeId, start, end)) {
            throw new ConflictException("This time overlaps another planned task on the same day");
        }
    }
}
