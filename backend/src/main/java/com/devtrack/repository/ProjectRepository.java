package com.devtrack.repository;

import com.devtrack.entity.Project;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ProjectRepository extends JpaRepository<Project, Long>, JpaSpecificationExecutor<Project> {

    @Query(value = "select distinct p from Project p left join p.members m "
            + "where p.projectManager.id = :userId or m.id = :userId",
            countQuery = "select count(distinct p) from Project p left join p.members m "
                    + "where p.projectManager.id = :userId or m.id = :userId")
    Page<Project> findAccessibleByUserId(@Param("userId") Long userId, Pageable pageable);

    @Query("select distinct p from Project p left join p.members m "
            + "where p.projectManager.id = :userId or m.id = :userId")
    List<Project> findAllAccessibleByUserId(@Param("userId") Long userId);

    @Query(value = "select distinct p from Project p left join p.members m "
            + "where (p.projectManager.id = :userId or m.id = :userId) "
            + "and lower(p.name) like :pattern",
            countQuery = "select count(distinct p) from Project p left join p.members m "
                    + "where (p.projectManager.id = :userId or m.id = :userId) "
                    + "and lower(p.name) like :pattern")
    Page<Project> searchAccessibleByUserId(@Param("userId") Long userId,
                                           @Param("pattern") String pattern,
                                           Pageable pageable);

    @Query("select p from Project p where p.id = :projectId "
            + "and (p.projectManager.id = :userId or exists "
            + "(select 1 from Project p2 join p2.members m where p2.id = :projectId and m.id = :userId))")
    Optional<Project> findAccessibleById(@Param("projectId") Long projectId, @Param("userId") Long userId);

    @Query("select count(m) > 0 from Project p join p.members m where p.id = :projectId and m.id = :userId")
    boolean isMember(@Param("projectId") Long projectId, @Param("userId") Long userId);

    @Query("select p.id from Project p")
    List<Long> findAllIds();
}
