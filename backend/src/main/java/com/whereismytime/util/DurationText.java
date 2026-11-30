package com.whereismytime.util;

/** Natural-language durations for insights. */
public final class DurationText {

    private DurationText() {
    }

    /** 10800 -> "3 hours", 6300 -> "1 hour and 45 minutes", 2700 -> "45 minutes". */
    public static String amount(long seconds) {
        long minutes = Math.round(Math.abs(seconds) / 60.0);
        if (minutes == 0) {
            return "less than a minute";
        }
        long h = minutes / 60;
        long m = minutes % 60;
        if (h == 0) {
            return plural(m, "minute");
        }
        return m == 0 ? plural(h, "hour") : plural(h, "hour") + " and " + plural(m, "minute");
    }

    /** Differences below two hours read better in minutes: 5400 -> "90 minutes". */
    public static String difference(long seconds) {
        long minutes = Math.round(Math.abs(seconds) / 60.0);
        return minutes < 120 ? plural(minutes, "minute") : amount(seconds);
    }

    private static String plural(long n, String unit) {
        return n + " " + unit + (n == 1 ? "" : "s");
    }
}
