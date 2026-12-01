package com.devtrack.repository;

import com.devtrack.entity.Task;
import com.devtrack.entity.TaskStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;

public interface TaskRepository extends JpaRepository<Task, Long>, JpaSpecificationExecutor<Task> {

    Page<Task> findByProjectId(Long projectId, Pageable pageable);

    List<Task> findByProjectIdOrderByCreatedAtDesc(Long projectId);

    long countByProjectId(Long projectId);

    long countByProjectIdAndStatus(Long projectId, TaskStatus status);

    long countByProjectIdAndAssigneeId(Long projectId, Long assigneeId);

    long countByProjectIdAndAssigneeIdAndStatus(Long projectId, Long assigneeId, TaskStatus status);

    long countByProjectIdAndAssigneeIdAndDueDateBeforeAndStatusNot(
            Long projectId, Long assigneeId, LocalDate date, TaskStatus status);

    @Query("select count(t) from Task t where t.project.id in :projectIds")
    long countByProjectIds(@Param("projectIds") Collection<Long> projectIds);

    @Query("select count(t) from Task t where t.project.id in :projectIds and t.status = :status")
    long countByProjectIdsAndStatus(@Param("projectIds") Collection<Long> projectIds,
                                    @Param("status") TaskStatus status);

    @Query("select count(t) from Task t where t.project.id in :projectIds "
            + "and t.dueDate < :today and t.status <> :doneStatus")
    long countOverdue(@Param("projectIds") Collection<Long> projectIds,
                      @Param("today") LocalDate today,
                      @Param("doneStatus") TaskStatus doneStatus);

    @Query("select t.status, count(t) from Task t where t.project.id in :projectIds group by t.status")
    List<Object[]> countGroupedByStatus(@Param("projectIds") Collection<Long> projectIds);

    @Query("select t.priority, count(t) from Task t where t.project.id in :projectIds group by t.priority")
    List<Object[]> countGroupedByPriority(@Param("projectIds") Collection<Long> projectIds);

    List<Task> findTop10ByProjectIdInOrderByUpdatedAtDesc(Collection<Long> projectIds);

    @Query("select count(t) from Task t where t.project.id = :projectId and t.assignee.id = :userId "
            + "and t.dueDate < :today and t.status <> :doneStatus")
    long countOverdueForMember(@Param("projectId") Long projectId,
                               @Param("userId") Long userId,
                               @Param("today") LocalDate today,
                               @Param("doneStatus") TaskStatus doneStatus);

    @Query("select t.project.id, count(t), "
            + "sum(case when t.status = :doneStatus then 1 else 0 end) "
            + "from Task t where t.project.id in :projectIds group by t.project.id")
    List<Object[]> projectTaskStats(@Param("projectIds") Collection<Long> projectIds,
                                    @Param("doneStatus") TaskStatus doneStatus);

    @Query("select t.assignee.id, count(t), "
            + "sum(case when t.status = :doneStatus then 1 else 0 end), "
            + "sum(case when t.status <> :doneStatus and t.dueDate < :today then 1 else 0 end) "
            + "from Task t where t.project.id = :projectId and t.assignee is not null "
            + "group by t.assignee.id")
    List<Object[]> memberStats(@Param("projectId") Long projectId,
                               @Param("doneStatus") TaskStatus doneStatus,
                               @Param("today") LocalDate today);

    List<Task> findByProjectIdAndAssigneeId(Long projectId, Long assigneeId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from Task t where t.project.id = :projectId")
    void deleteByProjectId(@Param("projectId") Long projectId);
}
