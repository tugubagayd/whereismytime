package com.whereismytime.mapper;

import com.whereismytime.dto.ActivityResponse;
import com.whereismytime.entity.Activity;
import org.springframework.stereotype.Component;

@Component
public class ActivityMapper {

    private final CategoryMapper categoryMapper;

    public ActivityMapper(CategoryMapper categoryMapper) {
        this.categoryMapper = categoryMapper;
    }

    public ActivityResponse toResponse(Activity a) {
        return new ActivityResponse(a.getId(), a.getName(), a.getDescription(),
                categoryMapper.toResponse(a.getCategory()), a.getStartTime(), a.getEndTime(),
                a.getDurationSeconds(), a.getActivityDate(), a.isRunning(),
                a.getPlannedTask() == null ? null : a.getPlannedTask().getId(),
                a.getPlannedTask() == null ? null : a.getPlannedTask().getTitle());
    }
}
