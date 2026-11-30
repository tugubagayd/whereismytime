package com.whereismytime.util;

import com.whereismytime.exception.BadRequestException;

import java.time.DateTimeException;
import java.time.ZoneId;

public final class TimeZones {

    private TimeZones() {
    }

    /** Validates an IANA timezone id and returns its canonical form. */
    public static String requireValid(String timezone) {
        try {
            return ZoneId.of(timezone.trim()).getId();
        } catch (DateTimeException | NullPointerException e) {
            throw new BadRequestException("Unknown timezone: " + timezone);
        }
    }
}
