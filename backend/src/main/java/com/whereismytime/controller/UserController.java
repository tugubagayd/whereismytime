package com.whereismytime.controller;

import com.whereismytime.dto.AuthResponse;
import com.whereismytime.dto.ChangePasswordRequest;
import com.whereismytime.dto.UpdateProfileRequest;
import com.whereismytime.dto.UserResponse;
import com.whereismytime.security.AuthenticatedUser;
import com.whereismytime.service.UserService;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/users/me")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping
    public UserResponse me(@AuthenticationPrincipal AuthenticatedUser user) {
        return userService.getProfile(user.id());
    }

    @PutMapping
    public UserResponse update(@AuthenticationPrincipal AuthenticatedUser user,
                               @Valid @RequestBody UpdateProfileRequest request) {
        return userService.updateProfile(user.id(), request);
    }

    @PutMapping("/password")
    public AuthResponse changePassword(@AuthenticationPrincipal AuthenticatedUser user,
                                       @Valid @RequestBody ChangePasswordRequest request) {
        return userService.changePassword(user.id(), request);
    }
}
