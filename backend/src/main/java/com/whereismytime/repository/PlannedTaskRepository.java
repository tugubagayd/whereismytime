package com.whereismytime.repository;

import com.whereismytime.entity.PlannedTask;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;

public interface PlannedTaskRepository extends JpaRepository<PlannedTask, Long> {

    @Query("""
            select t from PlannedTask t join fetch t.plan p join fetch t.category
            where p.user.id = :userId and p.planDate between :from and :to
            order by p.planDate, t.plannedStart
            """)
    List<PlannedTask> findInRange(@Param("userId") Long userId,
                                  @Param("from") LocalDate from,
                                  @Param("to") LocalDate to);

    @Query("""
            select t from PlannedTask t join fetch t.plan p join fetch t.category
            where t.id = :id and p.user.id = :userId
            """)
    Optional<PlannedTask> findOwned(@Param("id") Long id, @Param("userId") Long userId);

    long countByCategoryId(Long categoryId);

    /** Title search for the global search box (lower-case LIKE pattern with escaped wildcards). */
    @Query("""
            select t from PlannedTask t join fetch t.plan p join fetch t.category
            where p.user.id = :userId and lower(t.title) like :pattern escape '\\'
            order by p.planDate desc, t.plannedStart
            """)
    List<PlannedTask> searchByTitle(@Param("userId") Long userId, @Param("pattern") String pattern,
                                    org.springframework.data.domain.Pageable pageable);

    /** True if another task of the same plan intersects [start, end). Touching windows are allowed. */
    @Query("""
            select count(t) > 0 from PlannedTask t
            where t.plan.id = :planId and t.id <> :excludeId
              and t.plannedStart < :end and t.plannedEnd > :start
            """)
    boolean existsOverlap(@Param("planId") Long planId,
                          @Param("excludeId") Long excludeId,
                          @Param("start") LocalTime start,
                          @Param("end") LocalTime end);
}
