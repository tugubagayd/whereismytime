package com.whereismytime.dto;

import com.whereismytime.entity.Productivity;

public record CategoryResponse(Long id, String name, String color, Productivity productivity, boolean archived) {
}
