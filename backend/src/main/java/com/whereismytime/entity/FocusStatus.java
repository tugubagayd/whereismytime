package com.whereismytime.entity;

public enum FocusStatus {
    RUNNING,
    PAUSED,
    /** Reached its planned duration. */
    COMPLETED,
    /** Stopped before the planned duration. */
    INTERRUPTED;

    public boolean isActive() {
        return this == RUNNING || this == PAUSED;
    }
}
