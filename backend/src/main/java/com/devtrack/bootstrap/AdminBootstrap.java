package com.devtrack.bootstrap;

import com.devtrack.entity.Role;
import com.devtrack.entity.User;
import com.devtrack.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

@Component
@Order(0)
public class AdminBootstrap implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminBootstrap.class);

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.admin-bootstrap.email:}")
    private String email;

    @Value("${app.admin-bootstrap.password:}")
    private String password;

    @Value("${app.admin-bootstrap.first-name:Admin}")
    private String firstName;

    @Value("${app.admin-bootstrap.last-name:DevTrack}")
    private String lastName;

    public AdminBootstrap(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (email == null || email.isBlank()) {
            log.info("Aucun email administrateur configure : initialisation ignoree.");
            return;
        }
        if (password == null || password.isBlank()) {
            throw new IllegalStateException("ADMIN_PASSWORD est requis lorsque ADMIN_EMAIL est configure.");
        }
        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            return;
        }
        userRepository.save(new User(firstName.trim(), lastName.trim(), normalizedEmail,
                passwordEncoder.encode(password), Role.ADMIN));
        log.info("Compte administrateur initialise : {}", normalizedEmail);
    }
}
