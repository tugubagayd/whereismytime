package com.whereismytime.security;

/** Principal stored in the security context for an authenticated request. */
public record AuthenticatedUser(Long id, String email) {
}
