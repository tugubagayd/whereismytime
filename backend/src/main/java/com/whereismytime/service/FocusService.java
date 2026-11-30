package com.whereismytime.service;

import com.whereismytime.dto.FocusSessionResponse;
import com.whereismytime.dto.FocusSettings;
import com.whereismytime.dto.FocusStartRequest;
import com.whereismytime.dto.FocusStatsResponse;
import com.whereismytime.dto.FocusStatsResponse.Cycle;
import com.whereismytime.dto.FocusStatsResponse.DayFocus;
import com.whereismytime.dto.PageResponse;
import com.whereismytime.entity.FocusSession;
import com.whereismytime.entity.FocusSessionType;
import com.whereismytime.entity.FocusStatus;
import com.whereismytime.entity.PlannedTask;
import com.whereismytime.entity.User;
import com.whereismytime.exception.ConflictException;
import com.whereismytime.exception.ResourceNotFoundException;
import com.whereismytime.mapper.FocusMapper;
import com.whereismytime.repository.FocusSessionRepository;
import com.whereismytime.util.DateRanges;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Focus timer. The server is the source of truth: elapsed time is derived from timestamps, so a closed
 * browser tab cannot corrupt a session. A session that ran past its planned end is completed automatically
 * at exactly its planned end.
 */
@Service
@Transactional
public class FocusService {

    static final int COMPLETION_TOLERANCE_SECONDS = 5;
    private static final EnumSet<FocusStatus> ACTIVE = EnumSet.of(FocusStatus.RUNNING, FocusStatus.PAUSED);
    private static final String ALREADY_ACTIVE = "A focus session is already in progress. Stop it before starting a new one.";

    private final FocusSessionRepository repository;
    private final UserService userService;
    private final CategoryService categoryService;
    private final PlannerService plannerService;
    private final FocusMapper mapper;
    private final Clock clock;

    public FocusService(FocusSessionRepository repository, UserService userService, CategoryService categoryService,
                        PlannerService plannerService, FocusMapper mapper, Clock clock) {
        this.repository = repository;
        this.userService = userService;
        this.categoryService = categoryService;
        this.plannerService = plannerService;
        this.mapper = mapper;
        this.clock = clock;
    }

    /** Completes the user's session if its planned time has already passed (used before reading sessions). */
    public void finishExpired(Long userId) {
        activeSession(userId);
    }

    public Optional<FocusSessionResponse> current(Long userId) {
        return activeSession(userId).map(s -> mapper.toResponse(s, now()));
    }

    public FocusSessionResponse start(Long userId, FocusStartRequest request) {
        if (activeSession(userId).isPresent()) {
            throw new ConflictException(ALREADY_ACTIVE);
        }
        User user = userService.requireUser(userId);
        int minutes = request.minutes() != null ? request.minutes() : switch (request.type()) {
            case FOCUS -> user.getFocusMinutes();
            case SHORT_BREAK -> user.getShortBreakMinutes();
            case LONG_BREAK -> user.getLongBreakMinutes();
        };
        Instant now = now();
        FocusSession s = new FocusSession();
        s.setUser(user);
        s.setSessionType(request.type());
        s.setPlannedSeconds(minutes * 60);
        s.setStartedAt(now);
        s.setSessionDate(now.atZone(user.zoneId()).toLocalDate());
        s.setStatus(FocusStatus.RUNNING);
        if (request.type() == FocusSessionType.FOCUS) {
            if (request.plannedTaskId() != null) {
                PlannedTask task = plannerService.requireOwned(userId, request.plannedTaskId());
                s.setPlannedTask(task);
                s.setCategory(task.getCategory());
            }
            if (request.categoryId() != null) {
                s.setCategory(categoryService.requireUsable(userId, request.categoryId()));
            }
            String title = request.title() == null || request.title().isBlank() ? null : request.title().trim();
            s.setTitle(title != null ? title : s.getPlannedTask() != null ? s.getPlannedTask().getTitle() : null);
        } else {
            s.setTitle(request.type() == FocusSessionType.SHORT_BREAK ? "Short break" : "Long break");
        }
        try {
            return mapper.toResponse(repository.saveAndFlush(s), now);
        } catch (DataIntegrityViolationException e) {
            throw new ConflictException(ALREADY_ACTIVE); // simultaneous start rejected by the DB index
        }
    }

    public FocusSessionResponse pause(Long userId, Long id) {
        FocusSession s = requireActive(userId, id);
        if (s.getStatus() != FocusStatus.RUNNING) {
            throw new ConflictException("The session is not running");
        }
        s.pause(now());
        return mapper.toResponse(s, now());
    }

    public FocusSessionResponse resume(Long userId, Long id) {
        FocusSession s = requireActive(userId, id);
        if (s.getStatus() != FocusStatus.PAUSED) {
            throw new ConflictException("The session is not paused");
        }
        s.resume(now());
        return mapper.toResponse(s, now());
    }

    /** Ends the session now: COMPLETED if the planned time was reached, otherwise INTERRUPTED. */
    public FocusSessionResponse stop(Long userId, Long id) {
        FocusSession s = requireActive(userId, id);
        s.finish(now(), COMPLETION_TOLERANCE_SECONDS);
        return mapper.toResponse(s, now());
    }

    @Transactional(readOnly = true)
    public PageResponse<FocusSessionResponse> history(Long userId, int page, int size) {
        Instant now = now();
        var pageable = PageRequest.of(Math.max(page, 0), Math.clamp(size, 1, 100));
        return PageResponse.of(repository.findByUserIdOrderByStartedAtDesc(userId, pageable), s -> mapper.toResponse(s, now));
    }

    public FocusStatsResponse stats(Long userId) {
        activeSession(userId); // completes an expired session first, so statistics are current
        User user = userService.requireUser(userId);
        Instant now = now();
        LocalDate today = now.atZone(user.zoneId()).toLocalDate();
        LocalDate weekStart = DateRanges.weekStart(today);
        LocalDate weekEnd = DateRanges.weekEnd(today);
        LocalDate from = weekStart.minusDays(30).isBefore(today.minusDays(30)) ? weekStart.minusDays(30) : today.minusDays(30);

        List<FocusSession> sessions = repository.findByUserIdAndSessionTypeAndSessionDateBetween(
                userId, FocusSessionType.FOCUS, from, weekEnd.isAfter(today) ? weekEnd : today);
        Map<LocalDate, long[]> byDay = new HashMap<>(); // [focusedSeconds, completedSessions]
        long completedSum = 0;
        int completedCount = 0;
        int interruptedToday = 0;
        for (FocusSession s : sessions) {
            long[] d = byDay.computeIfAbsent(s.getSessionDate(), k -> new long[2]);
            d[0] += s.focusedAt(now);
            if (s.getStatus() == FocusStatus.COMPLETED) {
                d[1]++;
                if (!s.getSessionDate().isBefore(today.minusDays(29))) {
                    completedSum += s.getFocusedSeconds();
                    completedCount++;
                }
            } else if (s.getStatus() == FocusStatus.INTERRUPTED && s.getSessionDate().equals(today)) {
                interruptedToday++;
            }
        }

        List<DayFocus> week = new ArrayList<>();
        long weekTotal = 0;
        for (LocalDate d = weekStart; !d.isAfter(weekEnd); d = d.plusDays(1)) {
            long[] v = byDay.getOrDefault(d, new long[2]);
            week.add(new DayFocus(d, v[0], (int) v[1]));
            weekTotal += v[0];
        }

        int completedToday = (int) byDay.getOrDefault(today, new long[2])[1];
        int cycles = user.getFocusCycles();
        int inSet = completedToday % cycles;
        // The break that is due now: a long break right after a set has been completed, otherwise a short one.
        FocusSessionType breakDue = completedToday > 0 && inSet == 0 ? FocusSessionType.LONG_BREAK : FocusSessionType.SHORT_BREAK;
        Cycle cycle = new Cycle(completedToday, cycles, inSet, completedToday / cycles, breakDue);

        int[] streaks = streaks(repository.completedFocusDates(userId, today.minusDays(365)), today);
        long dailyGoal = user.getDailyFocusGoalMinutes() * 60L;
        return new FocusStatsResponse(today, byDay.getOrDefault(today, new long[2])[0],
                byDay.getOrDefault(today.minusDays(1), new long[2])[0], completedToday, interruptedToday,
                completedCount == 0 ? 0 : completedSum / completedCount, completedCount, dailyGoal,
                weekStart, weekEnd, week, weekTotal, dailyGoal * 7, streaks[0], streaks[1], cycle, settings(user));
    }

    /**
     * [current, best] streak of consecutive days with at least one completed focus session. The current
     * streak may end today or yesterday (today is not over yet).
     */
    static int[] streaks(List<LocalDate> dates, LocalDate today) {
        int best = 0;
        int run = 0;
        LocalDate previous = null;
        for (LocalDate d : dates) {
            run = previous != null && previous.plusDays(1).equals(d) ? run + 1 : 1;
            best = Math.max(best, run);
            previous = d;
        }
        int current = previous != null && !previous.isBefore(today.minusDays(1)) ? run : 0;
        return new int[]{current, best};
    }

    @Transactional(readOnly = true)
    public FocusSettings getSettings(Long userId) {
        return settings(userService.requireUser(userId));
    }

    public FocusSettings updateSettings(Long userId, FocusSettings request) {
        User user = userService.requireUser(userId);
        user.setFocusMinutes(request.focusMinutes());
        user.setShortBreakMinutes(request.shortBreakMinutes());
        user.setLongBreakMinutes(request.longBreakMinutes());
        user.setFocusCycles(request.cycles());
        user.setDailyFocusGoalMinutes(request.dailyFocusGoalMinutes());
        return settings(user);
    }

    /** Focused seconds per day for the dashboard (finished sessions + live active one). */
    @Transactional(readOnly = true)
    public long focusSecondsOn(Long userId, LocalDate date) {
        Instant now = now();
        return repository.findByUserIdAndSessionTypeAndSessionDateBetween(userId, FocusSessionType.FOCUS, date, date)
                .stream().mapToLong(s -> s.focusedAt(now)).sum();
    }

    private static FocusSettings settings(User u) {
        return new FocusSettings(u.getFocusMinutes(), u.getShortBreakMinutes(), u.getLongBreakMinutes(),
                u.getFocusCycles(), u.getDailyFocusGoalMinutes());
    }

    /** The user's running/paused session, after completing it if its planned time has already elapsed. */
    private Optional<FocusSession> activeSession(Long userId) {
        Optional<FocusSession> active = repository.findFirstByUserIdAndStatusIn(userId, ACTIVE);
        if (active.isPresent()) {
            FocusSession s = active.get();
            if (s.getStatus() == FocusStatus.RUNNING && !now().isBefore(s.plannedEnd())) {
                s.finish(s.plannedEnd(), COMPLETION_TOLERANCE_SECONDS);
                repository.flush();
                return Optional.empty();
            }
        }
        return active;
    }

    private FocusSession requireActive(Long userId, Long id) {
        FocusSession s = repository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Focus session not found"));
        if (s.getStatus().isActive() && s.getStatus() == FocusStatus.RUNNING && !now().isBefore(s.plannedEnd())) {
            s.finish(s.plannedEnd(), COMPLETION_TOLERANCE_SECONDS);
        }
        if (!s.getStatus().isActive()) {
            throw new ConflictException("This session has already ended");
        }
        return s;
    }

    private Instant now() {
        return clock.instant().truncatedTo(ChronoUnit.SECONDS);
    }
}
