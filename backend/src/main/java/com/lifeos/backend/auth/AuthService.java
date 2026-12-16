package com.lifeos.backend.auth;

import com.lifeos.backend.auth.dto.LoginRequest;
import com.lifeos.backend.auth.dto.RegisterRequest;
import com.lifeos.backend.common.error.ApiException;
import com.lifeos.backend.users.User;
import com.lifeos.backend.users.UserRepository;
import com.lifeos.backend.users.dto.UserResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.time.ZoneId;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.stereotype.Service;

@Service
public class AuthService {
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final SecurityContextRepository securityContextRepository;

    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder,
                       AuthenticationManager authenticationManager, SecurityContextRepository securityContextRepository) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.authenticationManager = authenticationManager;
        this.securityContextRepository = securityContextRepository;
    }

    public UserResponse register(RegisterRequest req) {
        String email = req.getEmail().toLowerCase().trim();
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new ApiException("EMAIL_EXISTS", "Email is already registered", 409);
        }
        String timezone = (req.getTimezone() == null || req.getTimezone().isBlank()) ? "UTC" : req.getTimezone().trim();
        try {
            ZoneId.of(timezone);
        } catch (Exception e) {
            throw new ApiException("VALIDATION_ERROR", "Invalid timezone", 400);
        }
        User user = new User();
        user.setName(req.getName().trim());
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(req.getPassword()));
        user.setTimezone(timezone);
        user = userRepository.save(user);
        return toResponse(user);
    }

    public UserResponse login(LoginRequest req, HttpServletRequest request, HttpServletResponse response) {
        Authentication authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(req.getEmail().toLowerCase().trim(), req.getPassword()));
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(authentication);
        SecurityContextHolder.setContext(context);
        securityContextRepository.saveContext(context, request, response);
        User user = userRepository.findByEmailIgnoreCase(req.getEmail()).orElseThrow(() -> new ApiException("UNAUTHORIZED", "Invalid email or password", 401));
        return toResponse(user);
    }

    public UserResponse me(Authentication authentication) {
        return toResponse(currentUser(authentication));
    }

    public UserResponse updateProfile(Authentication authentication, com.lifeos.backend.users.dto.UpdateProfileRequest req) {
        User user = currentUser(authentication);
        String timezone = req.getTimezone() == null ? "UTC" : req.getTimezone().trim();
        try {
            ZoneId.of(timezone);
        } catch (Exception e) {
            throw new ApiException("VALIDATION_ERROR", "Invalid timezone", 400);
        }
        user.setName(req.getName().trim());
        user.setTimezone(timezone);
        return toResponse(userRepository.save(user));
    }

    public void changePassword(Authentication authentication, com.lifeos.backend.users.dto.ChangePasswordRequest req) {
        User user = currentUser(authentication);
        if (!passwordEncoder.matches(req.getCurrentPassword(), user.getPasswordHash())) {
            throw new ApiException("INVALID_PASSWORD", "Current password is incorrect", 400);
        }
        if (passwordEncoder.matches(req.getNewPassword(), user.getPasswordHash())) {
            throw new ApiException("VALIDATION_ERROR", "New password must be different from current password", 400);
        }
        user.setPasswordHash(passwordEncoder.encode(req.getNewPassword()));
        userRepository.save(user);
    }

    public User currentUser(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated() || authentication.getName() == null) {
            throw new ApiException("UNAUTHORIZED", "Authentication required", 401);
        }
        return userRepository.findByEmailIgnoreCase(authentication.getName())
                .orElseThrow(() -> new ApiException("UNAUTHORIZED", "Authentication required", 401));
    }

    public static UserResponse toResponse(User user) {
        return new UserResponse(user.getId(), user.getName(), user.getEmail(), user.getTimezone(), user.getCreatedAt(), user.getUpdatedAt());
    }
}
