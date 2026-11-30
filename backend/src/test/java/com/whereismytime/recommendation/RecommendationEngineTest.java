package com.whereismytime.recommendation;

import com.whereismytime.entity.Productivity;
import com.whereismytime.recommendation.AnalysisInput.ActivitySample;
import com.whereismytime.recommendation.AnalysisInput.CategoryInfo;
import com.whereismytime.recommendation.AnalysisInput.TaskSample;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class RecommendationEngineTest {

    private static final LocalDate TODAY = LocalDate.of(2026, 3, 28);
    private static final LocalDate FROM = TODAY.minusDays(27);
    private static final long STUDY = 1, CODING = 2, SOCIAL = 3, CHORES = 4;
    private static final Map<Long, CategoryInfo> CATEGORIES = Map.of(
            STUDY, new CategoryInfo(STUDY, "Study", Productivity.PRODUCTIVE),
            CODING, new CategoryInfo(CODING, "Coding", Productivity.PRODUCTIVE),
            SOCIAL, new CategoryInfo(SOCIAL, "Social Media", Productivity.DISTRACTING),
            CHORES, new CategoryInfo(CHORES, "Chores", Productivity.NEUTRAL));

    private final RecommendationEngine engine = new RecommendationEngine();

    private static ActivitySample act(long cat, int daysAgo, String start, int minutes) {
        LocalDateTime s = LocalDateTime.of(TODAY.minusDays(daysAgo), LocalTime.parse(start));
        return new ActivitySample(cat, s.toLocalDate(), s, s.plusMinutes(minutes), minutes * 60L, null);
    }

    /** An activity linked to a planned task of {@code plannedMinutes}. */
    private static ActivitySample planned(long cat, int daysAgo, String start, int minutes, int plannedMinutes) {
        LocalDateTime s = LocalDateTime.of(TODAY.minusDays(daysAgo), LocalTime.parse(start));
        return new ActivitySample(cat, s.toLocalDate(), s, s.plusMinutes(minutes), minutes * 60L, plannedMinutes * 60L);
    }

    private static TaskSample task(long id, long cat, int daysAgo, int minutes, String status, int postponed) {
        return new TaskSample(id, "Task " + id, cat, TODAY.minusDays(daysAgo), minutes * 60L, status, postponed);
    }

    private static AnalysisInput input(List<ActivitySample> a, List<TaskSample> t) {
        return new AnalysisInput(FROM, TODAY, CATEGORIES, a, t);
    }

    /** Ten ordinary days: one 60-minute chores block per day (neutral, triggers nothing by itself). */
    private static List<ActivitySample> baseline() {
        List<ActivitySample> list = new ArrayList<>();
        for (int d = 1; d <= 10; d++) list.add(act(CHORES, d, "08:00", 60));
        return list;
    }

    private static List<String> types(List<Recommendation> recs) {
        return recs.stream().map(Recommendation::type).toList();
    }

    @Test
    void notEnoughDataProducesNothing() {
        List<ActivitySample> few = List.of(act(SOCIAL, 1, "20:00", 300), act(SOCIAL, 2, "20:00", 300));
        assertThat(engine.evaluate(input(few, List.of()))).isEmpty();
    }

    @Test
    void ordinaryDataProducesNoUnsupportedRecommendations() {
        // Every day planned and done as planned: nothing to recommend.
        List<TaskSample> plans = new ArrayList<>();
        for (int d = 1; d <= 10; d++) plans.add(task(d, CHORES, d, 60, "COMPLETED", 0));
        assertThat(engine.evaluate(input(baseline(), plans))).isEmpty();
        assertThat(engine.evaluate(input(baseline(), List.of()))).isEmpty();
    }

    @Test
    void distractingTimeOverPlanIsFlaggedWithEvidence() {
        List<ActivitySample> a = baseline();
        List<TaskSample> t = new ArrayList<>();
        for (int d = 1; d <= 4; d++) {
            t.add(task(d, SOCIAL, d, 60, "COMPLETED", 0));
            a.add(act(SOCIAL, d, "20:00", 150)); // 90 minutes over plan
        }
        Recommendation r = engine.evaluate(input(a, t)).stream()
                .filter(x -> x.type().equals("DISTRACTING_OVER_PLAN")).findFirst().orElseThrow();
        assertThat(r.priority()).isEqualTo(Recommendation.Priority.HIGH);
        assertThat(r.description()).contains("more time on Social Media than planned").contains("4 of 4");
        assertThat(r.benefitSecondsPerWeek()).isEqualTo(90 * 60 * 7);
        assertThat(r.evidence()).isNotEmpty();
    }

    @Test
    void productiveTimeAbovePlanIsNotTreatedAsAProblem() {
        List<ActivitySample> a = baseline();
        List<TaskSample> t = new ArrayList<>();
        for (int d = 1; d <= 4; d++) {
            t.add(task(d, STUDY, d, 60, "COMPLETED", 0));
            a.add(act(STUDY, d, "10:00", 150));
        }
        assertThat(types(engine.evaluate(input(a, t)))).doesNotContain("DISTRACTING_OVER_PLAN");
    }

    @Test
    void longStudySessionsSuggestSplitting() {
        List<ActivitySample> a = baseline();
        for (int d = 1; d <= 4; d++) a.add(act(STUDY, d, "09:00", 150));
        Recommendation r = engine.evaluate(input(a, List.of())).stream()
                .filter(x -> x.type().equals("LONG_SESSIONS")).findFirst().orElseThrow();
        assertThat(r.suggestion()).contains("dividing long study sessions into smaller tasks");
    }

    @Test
    void longBlocksThatWerePlannedThatLongAreNotFlagged() {
        List<ActivitySample> a = baseline();
        for (int d = 1; d <= 4; d++) a.add(planned(STUDY, d, "09:00", 180, 180)); // e.g. a 3-hour lecture
        assertThat(types(engine.evaluate(input(a, List.of())))).doesNotContain("LONG_SESSIONS");
        for (int d = 5; d <= 8; d++) a.add(planned(STUDY, d, "19:00", 150, 120)); // ran past a 2-hour plan
        assertThat(types(engine.evaluate(input(a, List.of())))).contains("LONG_SESSIONS");
    }

    @Test
    void codingSessionsLongerInTheEvening() {
        List<ActivitySample> a = baseline();
        for (int d = 1; d <= 3; d++) a.add(act(CODING, d, "19:00", 100));
        for (int d = 4; d <= 6; d++) a.add(act(CODING, d, "10:00", 50));
        Recommendation r = engine.evaluate(input(a, List.of())).stream()
                .filter(x -> x.type().equals("PEAK_TIME")).findFirst().orElseThrow();
        assertThat(r.description()).startsWith("Your coding sessions are usually longer in the evening");
        assertThat(engine.peakZone(input(a, List.of())).label()).isEqualTo("evening");
    }

    @Test
    void noPeakWhenSessionsAreSimilar() {
        List<ActivitySample> a = baseline();
        for (int d = 1; d <= 3; d++) a.add(act(CODING, d, "19:00", 60));
        for (int d = 4; d <= 6; d++) a.add(act(CODING, d, "10:00", 55));
        assertThat(types(engine.evaluate(input(a, List.of())))).doesNotContain("PEAK_TIME");
    }

    @Test
    void postponedTasksAndLowCompletion() {
        List<TaskSample> t = new ArrayList<>();
        for (int d = 1; d <= 10; d++) t.add(task(d, STUDY, d, 60, d <= 3 ? "COMPLETED" : "PLANNED", 0));
        t.add(task(99, STUDY, -2, 60, "PLANNED", 3));
        List<String> types = types(engine.evaluate(input(baseline(), t)));
        assertThat(types).contains("POSTPONED_TASK", "LOW_PLAN_COMPLETION");
    }

}
