package com.lifeos.backend.users;

import com.lifeos.backend.auth.AuthService;
import com.lifeos.backend.users.dto.ChangePasswordRequest;
import com.lifeos.backend.users.dto.UpdateProfileRequest;
import com.lifeos.backend.users.dto.UserResponse;
import jakarta.validation.Valid;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.Map;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/users")
@Tag(name = "Users", description = "Current user's profile and password settings")
public class UserController {
    private final AuthService authService;

    public UserController(AuthService authService) {
        this.authService = authService;
    }

    @GetMapping("/me")
    public UserResponse me(Authentication authentication) {
        return authService.me(authentication);
    }

    @PutMapping("/me")
    public UserResponse updateMe(Authentication authentication, @Valid @RequestBody UpdateProfileRequest request) {
        return authService.updateProfile(authentication, request);
    }

    @PutMapping("/me/password")
    public Map<String, String> changePassword(Authentication authentication, @Valid @RequestBody ChangePasswordRequest request) {
        authService.changePassword(authentication, request);
        return Map.of("message", "Password updated");
    }
}
