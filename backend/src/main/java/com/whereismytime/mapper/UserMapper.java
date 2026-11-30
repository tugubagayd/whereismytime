package com.whereismytime.mapper;

import com.whereismytime.dto.UserResponse;
import com.whereismytime.entity.User;
import org.springframework.stereotype.Component;

@Component
public class UserMapper {

    public UserResponse toResponse(User user) {
        return new UserResponse(user.getId(), user.getEmail(), user.getDisplayName(), user.getTimezone(),
                user.getDailyGoalMinutes(), user.getCreatedAt());
    }
}
