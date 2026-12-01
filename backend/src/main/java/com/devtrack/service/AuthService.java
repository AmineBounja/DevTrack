package com.devtrack.service;

import com.devtrack.dto.auth.AuthResponse;
import com.devtrack.dto.auth.LoginRequest;
import com.devtrack.dto.auth.RegisterRequest;
import com.devtrack.dto.user.UserResponse;
import com.devtrack.entity.Role;
import com.devtrack.entity.User;
import com.devtrack.exception.ConflictException;
import com.devtrack.mapper.UserMapper;
import com.devtrack.repository.UserRepository;
import com.devtrack.security.JwtService;
import com.devtrack.security.UserPrincipal;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

@Service
@Transactional
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final UserService userService;

    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder,
                       JwtService jwtService, UserService userService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.userService = userService;
    }

    public AuthResponse register(RegisterRequest request) {
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new ConflictException("Un compte utilise déjà cet email.");
        }
        User user = new User(
                request.firstName().trim(),
                request.lastName().trim(),
                email,
                passwordEncoder.encode(request.password()),
                Role.DEVELOPER);
        userRepository.save(user);
        return buildResponse(user);
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        User user = userRepository.findByEmailIgnoreCase(request.email().trim())
                .orElseThrow(() -> new BadCredentialsException("Email ou mot de passe incorrect."));
        if (!user.isEnabled() || !passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new BadCredentialsException("Email ou mot de passe incorrect.");
        }
        return buildResponse(user);
    }

    @Transactional(readOnly = true)
    public UserResponse me(UserPrincipal current) {
        return UserMapper.toResponse(userService.requireUser(current.getId()));
    }

    private AuthResponse buildResponse(User user) {
        return new AuthResponse(
                jwtService.createToken(user),
                "Bearer",
                jwtService.expiresInSeconds(),
                UserMapper.toResponse(user));
    }
}
