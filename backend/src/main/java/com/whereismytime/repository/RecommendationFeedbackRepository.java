package com.whereismytime.repository;

import com.whereismytime.entity.RecommendationFeedback;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface RecommendationFeedbackRepository extends JpaRepository<RecommendationFeedback, Long> {

    List<RecommendationFeedback> findByUserIdOrderByUpdatedAtDesc(Long userId);

    Optional<RecommendationFeedback> findByUserIdAndRuleKey(Long userId, String ruleKey);
}
