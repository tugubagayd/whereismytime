package com.whereismytime.repository;

import com.whereismytime.entity.Activity;
import org.springframework.data.jpa.domain.Specification;

import java.time.LocalDate;

/** Composable filters for the activity history. */
public final class ActivitySpecifications {

    private ActivitySpecifications() {
    }

    public static Specification<Activity> ownedBy(Long userId) {
        return (root, query, cb) -> cb.equal(root.get("user").get("id"), userId);
    }

    public static Specification<Activity> dateFrom(LocalDate from) {
        return from == null ? null : (root, query, cb) -> cb.greaterThanOrEqualTo(root.get("activityDate"), from);
    }

    public static Specification<Activity> dateTo(LocalDate to) {
        return to == null ? null : (root, query, cb) -> cb.lessThanOrEqualTo(root.get("activityDate"), to);
    }

    public static Specification<Activity> inCategory(Long categoryId) {
        return categoryId == null ? null : (root, query, cb) -> cb.equal(root.get("category").get("id"), categoryId);
    }

    public static Specification<Activity> nameContains(String text) {
        if (text == null || text.isBlank()) {
            return null;
        }
        String escaped = text.trim().toLowerCase()
                .replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
        String pattern = "%" + escaped + "%";
        return (root, query, cb) -> cb.like(cb.lower(root.get("name")), pattern, '\\');
    }
}
