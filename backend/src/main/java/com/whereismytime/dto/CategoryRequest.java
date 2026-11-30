package com.whereismytime.dto;

import com.whereismytime.entity.Productivity;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CategoryRequest(
        @NotBlank @Size(max = 50) String name,
        @NotBlank @Pattern(regexp = "^#[0-9a-fA-F]{6}$", message = "must be a hex colour like #1a2b3c") String color,
        @NotNull Productivity productivity,
        Boolean archived) {
}
