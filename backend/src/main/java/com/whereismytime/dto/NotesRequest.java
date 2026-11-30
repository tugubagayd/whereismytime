package com.whereismytime.dto;

import jakarta.validation.constraints.Size;

public record NotesRequest(@Size(max = 2000) String notes) {
}
