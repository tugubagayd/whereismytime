package com.whereismytime.service;

import com.whereismytime.dto.AuthResponse;
import com.whereismytime.dto.LoginRequest;
import com.whereismytime.dto.RegisterRequest;
import com.whereismytime.entity.User;
import com.whereismytime.exception.ConflictException;
import com.whereismytime.exception.UnauthorizedException;
import com.whereismytime.mapper.UserMapper;
import com.whereismytime.repository.UserRepository;
import com.whereismytime.security.JwtService;
import com.whereismytime.util.TimeZones;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;
import java.util.Optional;

@Service
@Transactional
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final CategoryService categoryService;
    private final UserMapper userMapper;
    private final String dummyHash;

    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder, JwtService jwtService,
                       CategoryService categoryService, UserMapper userMapper) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.categoryService = categoryService;
        this.userMapper = userMapper;
        this.dummyHash = passwordEncoder.encode("timing-equalisation-placeholder");
    }

    public AuthResponse register(RegisterRequest request) {
        String email = normalizeEmail(request.email());
        if (userRepository.existsByEmail(email)) {
            throw new ConflictException("An account with this email already exists");
        }
        User user = new User();
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setDisplayName(request.displayName().trim());
        user.setTimezone(request.timezone() == null || request.timezone().isBlank()
                ? "UTC" : TimeZones.requireValid(request.timezone()));
        userRepository.save(user);
        categoryService.createDefaults(user);
        return authResponse(user);
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        Optional<User> user = userRepository.findByEmail(normalizeEmail(request.email()));
        // Always run one BCrypt comparison so response time does not reveal whether the email exists.
        String hash = user.map(User::getPasswordHash).orElse(dummyHash);
        boolean matches = passwordEncoder.matches(request.password(), hash);
        if (user.isEmpty() || !matches) {
            throw new UnauthorizedException("Invalid email or password");
        }
        return authResponse(user.get());
    }

    /** Invalidates every token issued so far for the user. */
    public void logout(Long userId) {
        userRepository.findById(userId).ifPresent(User::incrementTokenVersion);
    }

    AuthResponse authResponse(User user) {
        JwtService.IssuedToken token = jwtService.issue(user);
        return new AuthResponse(token.token(), token.expiresAt(), userMapper.toResponse(user));
    }

    static String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}
