package com.whereismytime.service;

import com.whereismytime.dto.AuthResponse;
import com.whereismytime.dto.ChangePasswordRequest;
import com.whereismytime.dto.UpdateProfileRequest;
import com.whereismytime.dto.UserResponse;
import com.whereismytime.entity.User;
import com.whereismytime.exception.BadRequestException;
import com.whereismytime.exception.ResourceNotFoundException;
import com.whereismytime.mapper.UserMapper;
import com.whereismytime.repository.ActivityRepository;
import com.whereismytime.repository.FocusSessionRepository;
import com.whereismytime.repository.UserRepository;
import com.whereismytime.util.TimeZones;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final UserMapper userMapper;
    private final AuthService authService;
    private final ActivityRepository activityRepository;
    private final FocusSessionRepository focusRepository;

    public UserService(UserRepository userRepository, PasswordEncoder passwordEncoder, UserMapper userMapper,
                       AuthService authService, ActivityRepository activityRepository,
                       FocusSessionRepository focusRepository) {
        this.focusRepository = focusRepository;
        this.activityRepository = activityRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.userMapper = userMapper;
        this.authService = authService;
    }

    @Transactional(readOnly = true)
    public User requireUser(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
    }

    @Transactional(readOnly = true)
    public UserResponse getProfile(Long userId) {
        return userMapper.toResponse(requireUser(userId));
    }

    public UserResponse updateProfile(Long userId, UpdateProfileRequest request) {
        User user = requireUser(userId);
        user.setDisplayName(request.displayName().trim());
        String timezone = TimeZones.requireValid(request.timezone());
        if (!timezone.equals(user.getTimezone())) {
            user.setTimezone(timezone);
            // Calendar dates are derived from the timezone, so re-derive them for every existing record.
            activityRepository.findByUserId(userId)
                    .forEach(a -> a.applyInterval(a.getStartTime(), a.getEndTime()));
            focusRepository.findByUserId(userId).forEach(f -> f.recomputeDate(user.zoneId()));
        }
        user.setDailyGoalMinutes(request.dailyGoalMinutes());
        return userMapper.toResponse(user);
    }

    /** Changes the password, revokes existing tokens and returns a fresh token for the caller. */
    public AuthResponse changePassword(Long userId, ChangePasswordRequest request) {
        User user = requireUser(userId);
        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new BadRequestException("Current password is incorrect");
        }
        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        user.incrementTokenVersion();
        userRepository.flush();
        return authService.authResponse(user);
    }
}
