package com.whereismytime.service;

import com.whereismytime.util.DurationText;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class DurationTextTest {

    @Test
    void amountsReadNaturally() {
        assertThat(DurationText.amount(3 * 3600)).isEqualTo("3 hours");
        assertThat(DurationText.amount(6300)).isEqualTo("1 hour and 45 minutes");
        assertThat(DurationText.amount(60)).isEqualTo("1 minute");
        assertThat(DurationText.amount(20)).isEqualTo("less than a minute");
    }

    @Test
    void shortDifferencesUseMinutes() {
        assertThat(DurationText.difference(5400)).isEqualTo("90 minutes");
        assertThat(DurationText.difference(-5400)).isEqualTo("90 minutes");
        assertThat(DurationText.difference(3 * 3600)).isEqualTo("3 hours");
    }
}
