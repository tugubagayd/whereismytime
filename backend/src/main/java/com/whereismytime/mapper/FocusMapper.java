package com.whereismytime.mapper;

import com.whereismytime.dto.FocusSessionResponse;
import com.whereismytime.entity.FocusSession;
import org.springframework.stereotype.Component;

import java.time.Instant;

@Component
public class FocusMapper {

    private final CategoryMapper categoryMapper;

    public FocusMapper(CategoryMapper categoryMapper) {
        this.categoryMapper = categoryMapper;
    }

    public FocusSessionResponse toResponse(FocusSession s, Instant now) {
        long focused = s.focusedAt(now);
        return new FocusSessionResponse(s.getId(), s.getSessionType(), s.getTitle(),
                s.getCategory() == null ? null : categoryMapper.toResponse(s.getCategory()),
                s.getPlannedTask() == null ? null : s.getPlannedTask().getId(),
                s.getPlannedTask() == null ? null : s.getPlannedTask().getTitle(),
                s.getPlannedSeconds(), s.getStartedAt(), s.getEndedAt(), s.getPausedAt(), s.getPausedSeconds(),
                focused, s.getStatus().isActive() ? Math.max(0, s.getPlannedSeconds() - focused) : 0,
                s.getStatus(), s.getSessionDate());
    }
}
