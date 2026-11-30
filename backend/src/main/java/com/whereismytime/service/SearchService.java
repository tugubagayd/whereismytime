package com.whereismytime.service;

import com.whereismytime.dto.SearchResponse;
import com.whereismytime.dto.SearchResponse.ActivityHit;
import com.whereismytime.dto.SearchResponse.CategoryHit;
import com.whereismytime.dto.SearchResponse.TaskHit;
import com.whereismytime.exception.BadRequestException;
import com.whereismytime.repository.ActivityRepository;
import com.whereismytime.repository.CategoryRepository;
import com.whereismytime.repository.PlannedTaskRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;

/** Simple name search over the user's own activities, planned tasks and categories. */
@Service
@Transactional(readOnly = true)
public class SearchService {

    static final int LIMIT = 5;

    private final ActivityRepository activityRepository;
    private final PlannedTaskRepository taskRepository;
    private final CategoryRepository categoryRepository;

    public SearchService(ActivityRepository activityRepository, PlannedTaskRepository taskRepository,
                         CategoryRepository categoryRepository) {
        this.activityRepository = activityRepository;
        this.taskRepository = taskRepository;
        this.categoryRepository = categoryRepository;
    }

    public SearchResponse search(Long userId, String rawQuery) {
        String q = rawQuery == null ? "" : rawQuery.trim();
        if (q.length() < 2 || q.length() > 100) {
            throw new BadRequestException("Search text must be 2–100 characters");
        }
        String lower = q.toLowerCase(Locale.ROOT);
        String pattern = "%" + lower.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%";
        var limit = PageRequest.of(0, LIMIT);

        List<ActivityHit> activities = activityRepository.searchByName(userId, pattern, limit).stream()
                .map(a -> new ActivityHit(a.getId(), a.getName(), a.getActivityDate(), a.getCategory().getName(), a.getCategory().getColor()))
                .toList();
        List<TaskHit> tasks = taskRepository.searchByTitle(userId, pattern, limit).stream()
                .map(t -> new TaskHit(t.getId(), t.getTitle(), t.getPlan().getPlanDate(), t.getCategory().getName(),
                        t.getCategory().getColor(), t.getStatus().name()))
                .toList();
        List<CategoryHit> categories = categoryRepository.findByUserIdOrderByArchivedAscNameAsc(userId).stream()
                .filter(c -> c.getName().toLowerCase(Locale.ROOT).contains(lower))
                .limit(LIMIT)
                .map(c -> new CategoryHit(c.getId(), c.getName(), c.getColor(), c.isArchived()))
                .toList();
        return new SearchResponse(q, activities, tasks, categories);
    }
}
