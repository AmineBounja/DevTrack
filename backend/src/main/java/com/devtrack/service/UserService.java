package com.devtrack.service;

import com.devtrack.common.PageResponse;
import com.devtrack.dto.user.ChangePasswordRequest;
import com.devtrack.dto.user.CreateUserRequest;
import com.devtrack.dto.user.UpdateProfileRequest;
import com.devtrack.dto.user.UpdateUserRequest;
import com.devtrack.dto.user.UserResponse;
import com.devtrack.dto.user.UserSummary;
import com.devtrack.entity.Role;
import com.devtrack.entity.User;
import com.devtrack.exception.BusinessException;
import com.devtrack.exception.ConflictException;
import com.devtrack.exception.NotFoundException;
import com.devtrack.mapper.UserMapper;
import com.devtrack.repository.UserRepository;
import com.devtrack.security.UserPrincipal;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

@Service
@Transactional
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public UserService(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional(readOnly = true)
    public PageResponse<UserResponse> list(String search, Role role, int page, int size) {
        Pageable pageable = PageRequest.of(Math.max(page, 0), clampSize(size),
                Sort.by("lastName").ascending().and(Sort.by("firstName").ascending()));
        String normalizedSearch = normalizeSearch(search);
        Specification<User> specification = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (normalizedSearch != null) {
                String pattern = "%" + normalizedSearch + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("firstName")), pattern),
                        cb.like(cb.lower(root.get("lastName")), pattern),
                        cb.like(cb.lower(root.get("email")), pattern)));
            }
            if (role != null) {
                predicates.add(cb.equal(root.get("role"), role));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };
        Page<User> users = userRepository.findAll(specification, pageable);
        return PageResponse.from(users, UserMapper::toResponse);
    }

    public UserResponse create(CreateUserRequest request) {
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new ConflictException("Un compte utilise déjà cet email.");
        }
        User user = new User(
                request.firstName().trim(),
                request.lastName().trim(),
                email,
                passwordEncoder.encode(request.password()),
                request.role());
        return UserMapper.toResponse(userRepository.save(user));
    }

    @Transactional(readOnly = true)
    public UserResponse get(Long id) {
        return UserMapper.toResponse(requireUser(id));
    }

    public UserResponse update(Long id, UpdateUserRequest request, UserPrincipal current) {
        User user = requireUser(id);
        if (user.getId().equals(current.getId())) {
            if (request.role() != Role.ADMIN) {
                throw new BusinessException("Vous ne pouvez pas retirer votre propre rôle administrateur.");
            }
            if (!request.enabled()) {
                throw new BusinessException("Vous ne pouvez pas désactiver votre propre compte.");
            }
        }
        user.setFirstName(request.firstName().trim());
        user.setLastName(request.lastName().trim());
        user.setRole(request.role());
        user.setEnabled(request.enabled());
        return UserMapper.toResponse(userRepository.save(user));
    }

    @Transactional(readOnly = true)
    public UserResponse me(UserPrincipal current) {
        return UserMapper.toResponse(requireUser(current.getId()));
    }

    public UserResponse updateProfile(UserPrincipal current, UpdateProfileRequest request) {
        User user = requireUser(current.getId());
        user.setFirstName(request.firstName().trim());
        user.setLastName(request.lastName().trim());
        return UserMapper.toResponse(userRepository.save(user));
    }

    @Transactional(readOnly = true)
    public List<UserSummary> directory() {
        return userRepository.findByEnabledTrueOrderByFirstNameAscLastNameAsc().stream()
                .map(UserMapper::toSummary)
                .toList();
    }

    public void changePassword(UserPrincipal current, ChangePasswordRequest request) {
        User user = requireUser(current.getId());
        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new BusinessException("Le mot de passe actuel est incorrect.");
        }
        if (passwordEncoder.matches(request.newPassword(), user.getPasswordHash())) {
            throw new BusinessException("Le nouveau mot de passe doit être différent de l'ancien.");
        }
        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);
    }

    @Transactional(readOnly = true)
    public User requireUser(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new NotFoundException("Utilisateur introuvable : " + id));
    }

    private String normalizeSearch(String search) {
        return search == null || search.isBlank() ? null : search.trim().toLowerCase(Locale.ROOT);
    }

    private int clampSize(int size) {
        return Math.min(Math.max(size, 1), 100);
    }
}
