package com.whereismytime.repository;

import com.whereismytime.entity.FocusSession;
import com.whereismytime.entity.FocusSessionType;
import com.whereismytime.entity.FocusStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface FocusSessionRepository extends JpaRepository<FocusSession, Long> {

    Optional<FocusSession> findFirstByUserIdAndStatusIn(Long userId, Collection<FocusStatus> statuses);

    Optional<FocusSession> findByIdAndUserId(Long id, Long userId);

    long countByCategoryId(Long categoryId);

    List<FocusSession> findByUserId(Long userId);

    Page<FocusSession> findByUserIdOrderByStartedAtDesc(Long userId, Pageable pageable);

    List<FocusSession> findByUserIdAndSessionTypeAndSessionDateBetween(Long userId, FocusSessionType type,
                                                                       LocalDate from, LocalDate to);

    @Query("""
            select distinct f.sessionDate from FocusSession f
            where f.user.id = :userId and f.sessionType = com.whereismytime.entity.FocusSessionType.FOCUS
              and f.status = com.whereismytime.entity.FocusStatus.COMPLETED and f.sessionDate >= :from
            order by f.sessionDate
            """)
    List<LocalDate> completedFocusDates(@Param("userId") Long userId, @Param("from") LocalDate from);
}
