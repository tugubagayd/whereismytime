package com.whereismytime.repository.projection;

/** Completed activity seconds linked to one planned task. */
public record TaskActual(Long taskId, Long seconds) {
}
