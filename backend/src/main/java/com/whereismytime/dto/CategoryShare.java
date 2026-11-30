package com.whereismytime.dto;

import com.whereismytime.entity.Productivity;

/** Time spent on one category and its share of the total. */
public record CategoryShare(Long categoryId, String name, String color, Productivity productivity,
                            long seconds, double percent) {
}
