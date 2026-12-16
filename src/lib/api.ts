export type User = {
  id: string;
  name: string;
  email: string;
  timezone: string;
  createdAt: string;
  updatedAt: string;
};

export type TaskPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";
export type TaskStatus = "PENDING" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
export type Category = { id: string; name: string; color: string | null; createdAt: string };
export type Task = {
  id: string;
  title: string;
  description: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  dueAt: string | null;
  estimatedMinutes: number | null;
  completedAt: string | null;
  categoryId: string | null;
  recurrenceRootId?: string | null;
  recurrenceOccurrenceAt?: string | null;
  categoryName: string | null;
  createdAt: string;
  updatedAt: string;
};
export type TaskPage = { items: Task[]; page: number; size: number; totalItems: number; totalPages: number };
export type GoalStatus = "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED" | "PAUSED" | "CANCELLED";
export type MilestoneStatus = "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";
export type GoalMilestone = { id: string; title: string; description: string | null; dueDate: string | null; status: MilestoneStatus; completedAt: string | null };
export type GoalLinkedTask = { id: string; title: string; status: TaskStatus };
export type Goal = {
  id: string; title: string; description: string | null; category: string | null; targetDate: string | null;
  status: GoalStatus; progressPercent: number; milestones: GoalMilestone[]; linkedTasks: GoalLinkedTask[];
  createdAt: string; updatedAt: string;
};
export type EventType = "APPOINTMENT" | "EVENT";
export type EventStatus = "SCHEDULED" | "CANCELLED";
export type CalendarEvent = {
  id: string; title: string; description: string | null; startAt: string; endAt: string;
  eventType: EventType; location: string | null; status: EventStatus; createdAt: string; updatedAt: string;
  recurrenceRootId?: string | null; recurrenceOccurrenceAt?: string | null;
};
export type RecurrenceFrequency = "DAILY" | "WEEKLY" | "MONTHLY";
export type RecurrenceStatus = "ACTIVE" | "CANCELLED";
export type RecurrenceRule = {
  id: string; taskId: string | null; eventId: string | null; frequency: RecurrenceFrequency; interval: number;
  daysOfWeek: string[]; endDate: string | null; timezone: string; status: RecurrenceStatus;
  createdAt: string; updatedAt: string;
};
export type ReminderType = "TASK_DEADLINE" | "APPOINTMENT" | "CUSTOM" | "OVERDUE";
export type ReminderStatus = "PENDING" | "PROCESSING" | "SENT" | "FAILED" | "CANCELLED";
export type Reminder = { id: string; taskId: string | null; taskTitle: string | null; eventId: string | null; eventTitle: string | null; type: ReminderType; scheduledAt: string; leadMinutes: number | null; status: ReminderStatus; sentAt: string | null; createdAt: string };
export type NotificationItem = { id: string; reminderId: string | null; title: string; message: string; type: ReminderType; readAt: string | null; createdAt: string };
export type TaskInput = {
  title: string;
  description: string | null;
  priority: TaskPriority;
  status?: TaskStatus;
  dueAt: string | null;
  estimatedMinutes: number | null;
  categoryId: string | null;
};
export type DashboardTaskSummary = {
  id: string; title: string; status: TaskStatus; priority: TaskPriority;
  dueAt: string | null; categoryName: string | null;
};
export type DashboardData = {
  taskTotals: number;
  completedTasks: number;
  pendingTasks: number;
  overdueTasks: number;
  dueTodayCount: number;
  dueToday: DashboardTaskSummary[];
  upcomingAppointments: { id: string; title: string; startAt: string; location: string | null }[];
  activeGoals: { id: string; title: string; targetDate: string | null; progressPercent: number }[];
  goalProgressSummary: { activeGoals: number; completedGoals: number; averageProgressPercent: number };
  recentActivities: { taskId: string; title: string; status: TaskStatus; updatedAt: string }[];
  upcomingReminders: { id: string; title: string; scheduledAt: string }[];
};

export type ApiError = {
  error?: {
    code?: string;
    message?: string;
    details?: string[];
  };
};

export type AiConversationSummary = { id: string; title: string; createdAt: string; updatedAt: string };
export type AiMessage = {
  id: string; role: "USER" | "ASSISTANT"; type: "CHAT" | "PROPOSAL"; content: string; createdAt: string;
  approvalStatus: "PENDING" | "APPROVED" | "DISMISSED" | null;
  actionType: "COMPLETE_TASK" | "CREATE_TASK" | "UPDATE_TASK" | "DELETE_TASK" | null;
  actionTargetId: string | null; actionPayload: Record<string, unknown> | null;
};
export type AiConversation = AiConversationSummary & { messages: AiMessage[] };
export type RoadmapPlan = {
  goal: { title: string; description: string | null; targetDate: string | null };
  availableHoursPerWeek: number | null;
  milestones: { title: string; description: string | null; dueDate: string | null; tasks: {
    title: string; description: string | null; priority: TaskPriority; dueAt: string | null; estimatedMinutes: number | null; dependsOn: string[];
  }[] }[];
};
export type RoadmapDraft = {
  id: string; title: string; plan: RoadmapPlan; status: "DRAFT" | "APPROVED"; approvedGoalId: string | null;
  createdAt: string; updatedAt: string;
};

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || "GET").toUpperCase();
  const headers = new Headers(options.headers || {});
  if (!headers.has("Content-Type") && options.body) headers.set("Content-Type", "application/json");

  if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    const csrf = await getCsrfToken();
    headers.set(csrf.headerName || "X-XSRF-TOKEN", csrf.token);
  }

  const res = await fetch(path, {
    ...options,
    method,
    headers,
    credentials: "include",
  });

  if (res.status === 204) return undefined as T;
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const err = (data || {}) as ApiError;
    const message = err.error?.message || "Request failed";
    const details = err.error?.details || [];
    throw new Error(details.length ? `${message}: ${details.join(", ")}` : message);
  }
  return data as T;
}

let csrfCache: { token: string; headerName: string } | null = null;
export async function getCsrfToken() {
  if (csrfCache) return csrfCache;
  const res = await fetch("/api/auth/csrf", { credentials: "include" });
  if (!res.ok) throw new Error("Failed to get CSRF token");
  csrfCache = (await res.json()) as { token: string; headerName: string };
  return csrfCache;
}

export function clearCsrfCache() {
  csrfCache = null;
}
