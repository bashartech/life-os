import { AlertTriangle, CheckCircle2, Circle, Clock, Flame, Minus, XCircle } from "lucide-react";
import type { TaskPriority, TaskStatus } from "@/lib/api";

export const taskStatusMeta: Record<
  TaskStatus,
  { label: string; badgeClass: string; icon: typeof Circle }
> = {
  PENDING: {
    label: "Pending",
    badgeClass: "border-white/15 bg-white/5 text-[#C5CDE0]",
    icon: Circle,
  },
  IN_PROGRESS: {
    label: "In progress",
    badgeClass: "border-[#246BFD]/40 bg-[#246BFD]/15 text-[#93C5FD]",
    icon: Clock,
  },
  COMPLETED: {
    label: "Completed",
    badgeClass: "border-emerald-400/35 bg-emerald-500/15 text-emerald-300",
    icon: CheckCircle2,
  },
  CANCELLED: {
    label: "Cancelled",
    badgeClass: "border-white/10 bg-white/5 text-[#8F9BB3]",
    icon: XCircle,
  },
};

export const taskPriorityMeta: Record<
  TaskPriority,
  { label: string; badgeClass: string; icon: typeof Minus }
> = {
  LOW: {
    label: "Low",
    badgeClass: "border-white/10 bg-white/5 text-[#8F9BB3]",
    icon: Minus,
  },
  MEDIUM: {
    label: "Medium",
    badgeClass: "border-[#4FD1FF]/30 bg-[#4FD1FF]/10 text-[#7DD3FC]",
    icon: Circle,
  },
  HIGH: {
    label: "High",
    badgeClass: "border-amber-400/35 bg-amber-500/15 text-amber-300",
    icon: AlertTriangle,
  },
  URGENT: {
    label: "Urgent",
    badgeClass: "border-rose-400/40 bg-rose-500/15 text-rose-300",
    icon: Flame,
  },
};

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  const meta = taskStatusMeta[status];
  const Icon = meta.icon;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      {meta.label}
    </span>
  );
}

export function TaskPriorityBadge({ priority }: { priority: TaskPriority }) {
  const meta = taskPriorityMeta[priority];
  const Icon = meta.icon;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      {meta.label}
    </span>
  );
}
