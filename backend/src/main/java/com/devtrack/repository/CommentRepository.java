package com.devtrack.repository;

import com.devtrack.entity.Comment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

public interface CommentRepository extends JpaRepository<Comment, Long> {

    List<Comment> findByTaskIdOrderByCreatedAtAsc(Long taskId);

    long countByTaskId(Long taskId);

    List<Comment> findTop10ByTaskProjectIdInOrderByCreatedAtDesc(Collection<Long> projectIds);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from Comment c where c.task.project.id = :projectId")
    void deleteByProjectId(@Param("projectId") Long projectId);
}
