package com.devtrack.repository;

import com.devtrack.entity.Role;
import com.devtrack.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long>, JpaSpecificationExecutor<User> {

    Optional<User> findByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCase(String email);

    long countByRole(Role role);

    List<User> findByRoleAndEnabledTrueOrderByFirstNameAscLastNameAsc(Role role);

    List<User> findByEnabledTrueOrderByFirstNameAscLastNameAsc();
}
