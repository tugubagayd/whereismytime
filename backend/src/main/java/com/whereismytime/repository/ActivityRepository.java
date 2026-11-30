package com.whereismytime.repository;

import com.whereismytime.entity.Activity;
import com.whereismytime.repository.projection.DayCategoryTotal;
import com.whereismytime.repository.projection.TaskActual;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ActivityRepository extends JpaRepository<Activity, Long>, JpaSpecificationExecutor<Activity> {

    Optional<Activity> findByIdAndUserId(Long id, Long userId);

    Optional<Activity> findFirstByUserIdAndEndTimeIsNull(Long userId);

    /** The latest record of the user that ends after the given instant (at most a few seconds ahead). */
    Optional<Activity> findFirstByUserIdAndEndTimeAfterOrderByEndTimeDesc(Long userId, Instant instant);

    List<Activity> findByUserId(Long userId);

    /** Name search for the global search box; {@code pattern} is a lower-case LIKE pattern with escaped wildcards. */
    @Query("""
            select a from Activity a join fetch a.category
            where a.user.id = :userId and lower(a.name) like :pattern escape '\\'
            order by a.startTime desc
            """)
    List<Activity> searchByName(@Param("userId") Long userId, @Param("pattern") String pattern,
                                org.springframework.data.domain.Pageable pageable);

    long countByCategoryId(Long categoryId);

    /** Completed activities of a date range, category fetched (input for behavioural analysis). */
    @Query("""
            select a from Activity a join fetch a.category left join fetch a.plannedTask
            where a.user.id = :userId and a.endTime is not null and a.activityDate between :from and :to
            order by a.startTime
            """)
    List<Activity> findCompletedInRange(@Param("userId") Long userId,
                                        @Param("from") LocalDate from,
                                        @Param("to") LocalDate to);

    @Query("""
            select new com.whereismytime.repository.projection.TaskActual(a.plannedTask.id, sum(a.durationSeconds))
            from Activity a
            where a.user.id = :userId and a.endTime is not null and a.plannedTask.id in :taskIds
            group by a.plannedTask.id
            """)
    List<TaskActual> sumByPlannedTask(@Param("userId") Long userId, @Param("taskIds") Collection<Long> taskIds);

    /**
     * True if any other activity of the user intersects [start, end). A running timer (end_time NULL)
     * is treated as open-ended. Intervals that only touch (a.end == start) do not overlap.
     */
    @Query("""
            select count(a) > 0 from Activity a
            where a.user.id = :userId
              and a.id <> :excludeId
              and a.startTime < :end
              and (a.endTime is null or a.endTime > :start)
            """)
    boolean existsOverlap(@Param("userId") Long userId,
                          @Param("excludeId") Long excludeId,
                          @Param("start") Instant start,
                          @Param("end") Instant end);

    /**
     * Completed seconds per (day, category) in an inclusive date range. Running timers are excluded
     * here and added live by the services, so no time is ever counted twice.
     */
    @Query("""
            select new com.whereismytime.repository.projection.DayCategoryTotal(
                a.activityDate, a.category.id, sum(a.durationSeconds))
            from Activity a
            where a.user.id = :userId and a.endTime is not null
              and a.activityDate between :from and :to
            group by a.activityDate, a.category.id
            """)
    List<DayCategoryTotal> sumByDayAndCategory(@Param("userId") Long userId,
                                               @Param("from") LocalDate from,
                                               @Param("to") LocalDate to);

    @Query("""
            select count(a) from Activity a
            where a.user.id = :userId and a.activityDate between :from and :to
            """)
    long countInRange(@Param("userId") Long userId,
                      @Param("from") LocalDate from,
                      @Param("to") LocalDate to);
}
