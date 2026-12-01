package com.devtrack.service;

import com.devtrack.dto.auth.AuthResponse;
import com.devtrack.dto.auth.LoginRequest;
import com.devtrack.dto.auth.RegisterRequest;
import com.devtrack.entity.Role;
import com.devtrack.entity.User;
import com.devtrack.exception.ConflictException;
import com.devtrack.repository.UserRepository;
import com.devtrack.security.JwtService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class AuthServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private JwtService jwtService;

    @Mock
    private UserService userService;

    @InjectMocks
    private AuthService authService;

    @Test
    void registerCreatesDeveloperAccountAndReturnsToken() {
        when(userRepository.existsByEmailIgnoreCase("nina@test.local")).thenReturn(false);
        when(passwordEncoder.encode("Passw0rd1")).thenReturn("hashed");
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(jwtService.createToken(any(User.class))).thenReturn("jwt-token");
        when(jwtService.expiresInSeconds()).thenReturn(7200L);

        AuthResponse response = authService.register(
                new RegisterRequest("Nina", "Dev", "Nina@Test.Local", "Passw0rd1"));

        assertThat(response.token()).isEqualTo("jwt-token");
        assertThat(response.tokenType()).isEqualTo("Bearer");
        assertThat(response.user().role()).isEqualTo(Role.DEVELOPER);
        assertThat(response.user().email()).isEqualTo("nina@test.local");
        verify(userRepository).save(org.mockito.ArgumentMatchers.argThat(
                user -> "hashed".equals(user.getPasswordHash())));
    }

    @Test
    void registerRejectsDuplicateEmail() {
        when(userRepository.existsByEmailIgnoreCase("nina@test.local")).thenReturn(true);

        assertThatThrownBy(() -> authService.register(
                new RegisterRequest("Nina", "Dev", "nina@test.local", "Passw0rd1")))
                .isInstanceOf(ConflictException.class)
                .hasMessageContaining("email");
    }

    @Test
    void loginReturnsTokenForValidCredentials() {
        User user = new User("Lina", "Dev", "lina@test.local", "hashed", Role.DEVELOPER);
        when(userRepository.findByEmailIgnoreCase("lina@test.local")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("Passw0rd1", "hashed")).thenReturn(true);
        when(jwtService.createToken(user)).thenReturn("jwt-token");
        when(jwtService.expiresInSeconds()).thenReturn(7200L);

        AuthResponse response = authService.login(new LoginRequest("lina@test.local", "Passw0rd1"));

        assertThat(response.token()).isEqualTo("jwt-token");
        assertThat(response.user().email()).isEqualTo("lina@test.local");
    }

    @Test
    void loginRejectsWrongPassword() {
        User user = new User("Lina", "Dev", "lina@test.local", "hashed", Role.DEVELOPER);
        when(userRepository.findByEmailIgnoreCase("lina@test.local")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("bad", "hashed")).thenReturn(false);

        assertThatThrownBy(() -> authService.login(new LoginRequest("lina@test.local", "bad")))
                .isInstanceOf(BadCredentialsException.class);
    }

    @Test
    void loginRejectsDisabledAccount() {
        User user = new User("Lina", "Dev", "lina@test.local", "hashed", Role.DEVELOPER);
        user.setEnabled(false);
        when(userRepository.findByEmailIgnoreCase("lina@test.local")).thenReturn(Optional.of(user));

        assertThatThrownBy(() -> authService.login(new LoginRequest("lina@test.local", "Passw0rd1")))
                .isInstanceOf(BadCredentialsException.class);
    }
}
