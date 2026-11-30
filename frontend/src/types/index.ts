// Types mirror the backend DTOs.

export type Productivity = 'PRODUCTIVE' | 'NEUTRAL' | 'DISTRACTING'

export interface User {
  id: number
  email: string
  displayName: string
  timezone: string
  dailyGoalMinutes: number
  createdAt: string
}

export interface AuthResponse {
  token: string
  expiresAt: string
  user: User
}

export interface Category {
  id: number
  name: string
  color: string
  productivity: Productivity
  archived: boolean
}

export interface Activity {
  id: number
  name: string
  description?: string
  category: Category
  startTime: string
  endTime?: string
  durationSeconds?: number
  activityDate: string
  running: boolean
  plannedTaskId?: number
  plannedTaskTitle?: string
}

export interface Page<T> {
  content: T[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

export interface CategorySlice {
  categoryId: number
  name: string
  color: string
  productivity: Productivity
  seconds: number
  percent: number
}

export interface DayTotal {
  date: string
  seconds: number
  productiveSeconds: number
}

export interface WeekSummary {
  weekStart: string
  weekEnd: string
  totalSeconds: number
  previousWeekTotalSeconds: number
  /** Previous week restricted to the same number of elapsed days. */
  previousWeekToDateSeconds: number
  dailyAverageSeconds: number
  activeDays: number
  daysElapsed: number
}

export interface Dashboard {
  date: string
  timezone: string
  totalTrackedSeconds: number
  productiveSeconds: number
  dailyGoalMinutes: number
  goalCompletionPercent: number
  activityCount: number
  topCategory?: CategorySlice
  categoryBreakdown: CategorySlice[]
  last7Days: DayTotal[]
  week: WeekSummary
  runningTimer?: Activity
  focusSeconds: number
  plan: {
    plannedSeconds: number
    dueSeconds: number
    tasksTotal: number
    tasksCompleted: number
    categories: CategoryComparison[]
  }
}

// ---------- Phase 2: planning & analysis ----------

export type Priority = 'LOW' | 'MEDIUM' | 'HIGH'
export type TaskStatus = 'PLANNED' | 'COMPLETED' | 'SKIPPED'

export interface Task {
  id: number
  date: string
  title: string
  description?: string
  category: Category
  plannedStart: string // HH:mm:ss
  plannedEnd: string
  plannedMinutes: number
  priority: Priority
  status: TaskStatus
  postponedCount: number
  completedAt?: string
  linkedActualSeconds: number
}

export interface DailyPlan {
  date: string
  notes?: string
  tasks: Task[]
  plannedMinutes: number
  taskCount: number
  completedCount: number
}

export type ComparisonStatus = 'ON_TRACK' | 'OVER_PLAN' | 'UNDER_PLAN' | 'NOT_STARTED' | 'UNPLANNED' | 'UPCOMING'

export interface CategoryComparison {
  categoryId: number
  name: string
  color: string
  productivity: Productivity
  plannedSeconds: number
  dueSeconds: number
  actualSeconds: number
  differenceSeconds: number
  completionPercent?: number
  status: ComparisonStatus
}

export type Tone = 'POSITIVE' | 'NEUTRAL' | 'ATTENTION'

export interface Insight {
  type: string
  tone: Tone
  message: string
  categoryId?: number
  plannedSeconds?: number
  actualSeconds?: number
}

export type Outcome = 'COMPLETED' | 'PENDING' | 'MISSED' | 'SKIPPED'

export interface PlanVsActual {
  from: string
  to: string
  today: string
  summary: {
    plannedSeconds: number
    dueSeconds: number
    actualSeconds: number
    planCoverPercent?: number
    tasksTotal: number
    tasksCompleted: number
    tasksPending: number
    tasksMissed: number
    tasksSkipped: number
    taskCompletionPercent?: number
    overplannedDays: number
  }
  categories: CategoryComparison[]
  days: { date: string; plannedSeconds: number; actualSeconds: number; tasksPlanned: number; tasksCompleted: number; overplanned: boolean }[]
  tasks: { task: Task; outcome: Outcome; linkedCompletionPercent?: number }[]
  insights: Insight[]
}

export interface AnalyticsSummary {
  from: string
  to: string
  categoryId?: number
  totals: {
    trackedSeconds: number
    productiveSeconds: number
    plannedSeconds: number
    daysInRange: number
    daysElapsed: number
    activeDays: number
    averageDailySeconds: number
  }
  categories: CategorySlice[]
  daily: { date: string; trackedSeconds: number; productiveSeconds: number; plannedSeconds: number }[]
  weekdays: { dayOfWeek: string; occurrences: number; averageSeconds: number; averageProductiveSeconds: number }[]
  productiveDays: {
    dailyGoalMinutes: number
    evaluatedDays: number
    goalMetDays: number
    top: { date: string; productiveSeconds: number; goalPercent: number }[]
  }
  postponedTasks: { taskId: number; title: string; categoryName: string; categoryColor: string; postponedCount: number; currentDate: string; status: TaskStatus }[]
}

export type Granularity = 'WEEK' | 'MONTH'

export interface TrendPeriod {
  start: string
  end: string
  trackedSeconds: number
  productiveSeconds: number
  plannedSeconds: number
  plannedElapsedSeconds: number
  tasksPlanned: number
  tasksCompleted: number
  daysElapsed: number
  averageDailySeconds: number
  complete: boolean
}

export interface Trends {
  granularity: Granularity
  categoryId?: number
  periods: TrendPeriod[]
  comparison: {
    currentAverageDailySeconds: number
    previousAverageDailySeconds: number
    changePercent?: number
    currentProductiveAverageSeconds: number
    previousProductiveAverageSeconds: number
  }
}

// ---------- Phase 3: focus mode ----------

export type FocusType = 'FOCUS' | 'SHORT_BREAK' | 'LONG_BREAK'
export type FocusStatus = 'RUNNING' | 'PAUSED' | 'COMPLETED' | 'INTERRUPTED'

export interface FocusSession {
  id: number
  type: FocusType
  title?: string
  category?: Category
  plannedTaskId?: number
  plannedTaskTitle?: string
  plannedSeconds: number
  startedAt: string
  endedAt?: string
  pausedAt?: string
  pausedSeconds: number
  focusedSeconds: number
  remainingSeconds: number
  status: FocusStatus
  sessionDate: string
}

export interface FocusSettings {
  focusMinutes: number
  shortBreakMinutes: number
  longBreakMinutes: number
  cycles: number
  dailyFocusGoalMinutes: number
}

export interface FocusStats {
  date: string
  todayFocusSeconds: number
  yesterdayFocusSeconds: number
  completedToday: number
  interruptedToday: number
  averageSessionSeconds: number
  averageSampleSize: number
  dailyGoalSeconds: number
  weekStart: string
  weekEnd: string
  week: { date: string; focusSeconds: number; completedSessions: number }[]
  weekTotalSeconds: number
  weeklyTargetSeconds: number
  currentStreakDays: number
  bestStreakDays: number
  cycle: { completedFocusToday: number; cyclesPerSet: number; completedInSet: number; setsCompletedToday: number; breakDue: FocusType }
  settings: FocusSettings
}

// ---------- Phase 3: recommendations ----------

export type RecoPriority = 'HIGH' | 'MEDIUM' | 'LOW'

export interface Recommendation {
  key: string
  type: string
  priority: RecoPriority
  tag: string
  title: string
  description: string
  suggestion: string
  expectedBenefit?: string
  benefitSecondsPerWeek?: number
  evidence: { label: string; value: string }[]
  action: { label: string; path: string }
}

export interface RecommendationOverview {
  from: string
  to: string
  activityCount: number
  activeDays: number
  enoughData: boolean
  minActiveDays: number
  summary: {
    active: number
    fresh: number
    accepted: number
    dismissed: number
    potentialSecondsPerWeek: number
    planAdherencePercent?: number
    planAdherenceGoal: number
    tasksDecided: number
  }
  recommendations: { recommendation: Recommendation; status: 'NEW' | 'ACCEPTED' }[]
  insights: {
    topCategory?: { name: string; color: string; seconds: number; sharePercent: number }
    peakZone?: { label: string; range: string; averageSeconds: number; sessions: number }
    friction?: { title: string; postponedCount: number }
  }
  history: { key: string; title: string; status: 'ACCEPTED' | 'DISMISSED'; updatedAt: string }[]
}

// ---------- Phase 3: what-if simulator ----------

export interface BaselineCategory {
  categoryId: number
  name: string
  color: string
  productivity: Productivity
  averageDailySeconds: number
  totalSeconds: number
  activeDays: number
}

export interface SimBaseline {
  from: string
  to: string
  days: number
  activeDays: number
  totalDailySeconds: number
  categories: BaselineCategory[]
}

export interface SimAllocation {
  categoryId: number
  proposedMinutesPerDay: number
}

export interface SimRow {
  categoryId: number
  name: string
  color: string
  productivity: Productivity
  currentDailySeconds: number
  proposedDailySeconds: number
  deltaDailySeconds: number
  deltaWeeklySeconds: number
  deltaMonthlySeconds: number
  delta12WeekSeconds: number
}

export interface SimResult {
  baseline: SimBaseline
  rows: SimRow[]
  totals: {
    currentDailySeconds: number
    proposedDailySeconds: number
    productiveCurrentDaily: number
    productiveProposedDaily: number
    distractingCurrentDaily: number
    distractingProposedDaily: number
    neutralCurrentDaily: number
    neutralProposedDaily: number
    productiveWeeklyChange: number
    distractingWeeklyChange: number
    freedWeeklySeconds: number
    addedWeeklySeconds: number
  }
  warnings: string[]
  advice: string[]
}

export interface Scenario {
  id: number
  name: string
  baselineDays: number
  allocations: SimAllocation[]
  updatedAt: string
}

// ---------- Phase 4: notifications & search ----------

export interface AppNotification {
  id: number
  type: 'FOCUS_COMPLETED' | 'OPEN_TASKS' | 'RECOMMENDATION' | string
  title: string
  message: string
  link?: string
  read: boolean
  createdAt: string
}

export interface SearchResults {
  query: string
  activities: { id: number; name: string; date: string; categoryName: string; categoryColor: string }[]
  tasks: { id: number; title: string; date: string; categoryName: string; categoryColor: string; status: TaskStatus }[]
  categories: { id: number; name: string; color: string; archived: boolean }[]
}
