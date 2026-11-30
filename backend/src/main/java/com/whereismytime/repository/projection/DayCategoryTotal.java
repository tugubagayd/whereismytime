package com.whereismytime.repository.projection;

import java.time.LocalDate;

/** Sum of completed activity seconds for one category on one calendar day. */
public record DayCategoryTotal(LocalDate date, Long categoryId, Long seconds) {
}
