package com.whereismytime.mapper;

import com.whereismytime.dto.TaskResponse;
import com.whereismytime.entity.PlannedTask;
import org.springframework.stereotype.Component;

@Component
public class TaskMapper {

    private final CategoryMapper categoryMapper;

    public TaskMapper(CategoryMapper categoryMapper) {
        this.categoryMapper = categoryMapper;
    }

    public TaskResponse toResponse(PlannedTask t, long linkedActualSeconds) {
        return new TaskResponse(t.getId(), t.getPlan().getPlanDate(), t.getTitle(), t.getDescription(),
                categoryMapper.toResponse(t.getCategory()), t.getPlannedStart(), t.getPlannedEnd(),
                t.getPlannedMinutes(), t.getPriority(), t.getStatus(), t.getPostponedCount(), t.getCompletedAt(),
                linkedActualSeconds);
    }
}
