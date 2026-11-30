import type {
  Activity,
  AppNotification,
  AnalyticsSummary,
  AuthResponse,
  Category,
  DailyPlan,
  Dashboard,
  FocusSession,
  FocusSettings,
  FocusStats,
  FocusType,
  Granularity,
  Page,
  PlanVsActual,
  RecommendationOverview,
  Scenario,
  SearchResults,
  SimAllocation,
  SimBaseline,
  SimResult,
  Priority,
  Productivity,
  Task,
  TaskStatus,
  Trends,
  User,
} from '../types'
import { api } from './client'

export const authApi = {
  register: (data: { email: string; password: string; displayName: string; timezone: string }) =>
    api.post<AuthResponse>('/auth/register', data),
  login: (data: { email: string; password: string }) => api.post<AuthResponse>('/auth/login', data),
  logout: () => api.post<void>('/auth/logout'),
}

export const userApi = {
  me: () => api.get<User>('/users/me'),
  update: (data: { displayName: string; timezone: string; dailyGoalMinutes: number }) =>
    api.put<User>('/users/me', data),
  changePassword: (data: { currentPassword: string; newPassword: string }) =>
    api.put<AuthResponse>('/users/me/password', data),
}

export interface CategoryInput {
  name: string
  color: string
  productivity: Productivity
  archived?: boolean
}

export const categoryApi = {
  list: () => api.get<Category[]>('/categories'),
  create: (data: CategoryInput) => api.post<Category>('/categories', data),
  update: (id: number, data: CategoryInput) => api.put<Category>(`/categories/${id}`, data),
  remove: (id: number) => api.delete(`/categories/${id}`),
}

export interface ActivityInput {
  name: string
  categoryId: number
  description?: string
  startTime: string
  endTime?: string | null
  plannedTaskId?: number | null
}

export interface ActivityFilters {
  from?: string
  to?: string
  categoryId?: number
  q?: string
  page?: number
  size?: number
}

export const activityApi = {
  list: (filters: ActivityFilters) => api.get<Page<Activity>>('/activities', { ...filters }),
  create: (data: ActivityInput) => api.post<Activity>('/activities', data),
  update: (id: number, data: ActivityInput) => api.put<Activity>(`/activities/${id}`, data),
  remove: (id: number) => api.delete(`/activities/${id}`),
  currentTimer: () => api.get<Activity | undefined>('/activities/timer'),
  startTimer: (data: { name: string; categoryId: number; description?: string; plannedTaskId?: number }) =>
    api.post<Activity>('/activities/timer/start', data),
  stopTimer: () => api.post<Activity>('/activities/timer/stop'),
}

export const dashboardApi = {
  get: (date?: string) => api.get<Dashboard>('/dashboard', { date }),
}

export interface TaskInput {
  title: string
  categoryId: number
  description?: string
  plannedStart: string // HH:mm
  plannedEnd: string
  priority: Priority
}

export const plannerApi = {
  get: (date: string) => api.get<DailyPlan>(`/plans/${date}`),
  saveNotes: (date: string, notes: string) => api.put<DailyPlan>(`/plans/${date}/notes`, { notes }),
  createTask: (date: string, data: TaskInput) => api.post<Task>(`/plans/${date}/tasks`, data),
  updateTask: (id: number, data: TaskInput) => api.put<Task>(`/tasks/${id}`, data),
  removeTask: (id: number) => api.delete(`/tasks/${id}`),
  setStatus: (id: number, status: TaskStatus) => api.put<Task>(`/tasks/${id}/status`, { status }),
  reschedule: (id: number, date: string, plannedStart?: string, plannedEnd?: string) =>
    api.post<Task>(`/tasks/${id}/reschedule`, { date, plannedStart, plannedEnd }),
}

export const analysisApi = {
  planVsActual: (from: string, to: string) => api.get<PlanVsActual>('/analysis/plan-vs-actual', { from, to }),
  summary: (from: string, to: string, categoryId?: number) =>
    api.get<AnalyticsSummary>('/analytics/summary', { from, to, categoryId }),
  trends: (granularity: Granularity, periods?: number, categoryId?: number) =>
    api.get<Trends>('/analytics/trends', { granularity, periods, categoryId }),
}

export const focusApi = {
  current: () => api.get<FocusSession | undefined>('/focus/current'),
  start: (data: { type: FocusType; minutes?: number; title?: string; categoryId?: number; plannedTaskId?: number }) =>
    api.post<FocusSession>('/focus/start', data),
  pause: (id: number) => api.post<FocusSession>(`/focus/${id}/pause`),
  resume: (id: number) => api.post<FocusSession>(`/focus/${id}/resume`),
  stop: (id: number) => api.post<FocusSession>(`/focus/${id}/stop`),
  history: (page = 0, size = 10) => api.get<Page<FocusSession>>('/focus/history', { page, size }),
  stats: () => api.get<FocusStats>('/focus/stats'),
  settings: () => api.get<FocusSettings>('/focus/settings'),
  updateSettings: (data: FocusSettings) => api.put<FocusSettings>('/focus/settings', data),
}

export const recommendationApi = {
  overview: () => api.get<RecommendationOverview>('/recommendations'),
  setStatus: (key: string, status: 'NEW' | 'ACCEPTED' | 'DISMISSED') =>
    api.put<RecommendationOverview>('/recommendations/feedback', { key, status }),
}

export const simulatorApi = {
  baseline: (days: number) => api.get<SimBaseline>('/simulator/baseline', { days }),
  simulate: (baselineDays: number, allocations: SimAllocation[]) => api.post<SimResult>('/simulator/simulate', { baselineDays, allocations }),
  scenarios: () => api.get<Scenario[]>('/simulator/scenarios'),
  createScenario: (data: { name: string; baselineDays: number; allocations: SimAllocation[] }) => api.post<Scenario>('/simulator/scenarios', data),
  updateScenario: (id: number, data: { name: string; baselineDays: number; allocations: SimAllocation[] }) =>
    api.put<Scenario>(`/simulator/scenarios/${id}`, data),
  deleteScenario: (id: number) => api.delete(`/simulator/scenarios/${id}`),
}

export const notificationApi = {
  list: () => api.get<{ unreadCount: number; items: AppNotification[] }>('/notifications'),
  markRead: (id: number) => api.put<void>(`/notifications/${id}/read`),
  markAllRead: () => api.put<void>('/notifications/read-all'),
}

export const searchApi = {
  search: (q: string) => api.get<SearchResults>('/search', { q }),
}
