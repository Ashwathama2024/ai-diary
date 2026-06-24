import type { CategoryType, Note, Task } from "@/types";

const DAY = 86_400_000;

export type CategoryCount = { category: CategoryType; count: number };

export type Insights = {
  totalNotes: number;
  totalTasks: number;
  openTasks: number;
  completedTasks: number;
  completionPct: number;
  overdue: Task[];
  dueToday: Task[];
  dueThisWeek: Task[];
  highPriorityOpen: Task[];
  streak: number;
  categoryBreakdown: CategoryCount[];
  recentNotes: Note[];
};

export function startOfDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/**
 * Pure dashboard analytics derived from the in-memory notes/tasks.
 * Kept side-effect free so it is easily unit tested.
 */
export function computeInsights(notes: Note[], tasks: Task[], now = Date.now()): Insights {
  const todayStart = startOfDay(now);
  const tomorrowStart = todayStart + DAY;
  const weekEnd = todayStart + 7 * DAY;

  const completedTasks = tasks.filter((t) => t.completed).length;
  const totalTasks = tasks.length;
  const openTasks = totalTasks - completedTasks;
  const completionPct = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

  const open = tasks.filter((t) => !t.completed);
  const hasDue = (t: Task): t is Task & { dueDate: number } => typeof t.dueDate === "number";
  const overdue = open.filter((t) => hasDue(t) && t.dueDate < todayStart);
  const dueToday = open.filter((t) => hasDue(t) && t.dueDate >= todayStart && t.dueDate < tomorrowStart);
  const dueThisWeek = open.filter((t) => hasDue(t) && t.dueDate >= todayStart && t.dueDate < weekEnd);
  const highPriorityOpen = open.filter((t) => t.priority === "high");

  // Streak: consecutive days (ending today/yesterday) with any note or completed task.
  const activeDays = new Set<number>();
  for (const n of notes) {
    activeDays.add(startOfDay(n.createdAt));
    activeDays.add(startOfDay(n.updatedAt));
  }
  for (const t of tasks) {
    activeDays.add(startOfDay(t.createdAt));
    if (t.completed) activeDays.add(startOfDay(t.updatedAt));
  }
  let streak = 0;
  let cursor = todayStart;
  if (!activeDays.has(cursor)) cursor -= DAY; // grace: yesterday still counts
  while (activeDays.has(cursor)) {
    streak++;
    cursor -= DAY;
  }

  // Category breakdown across notes + tasks, biggest first.
  const counts = new Map<CategoryType, number>();
  for (const n of notes) counts.set(n.category, (counts.get(n.category) ?? 0) + 1);
  for (const t of tasks) counts.set(t.category, (counts.get(t.category) ?? 0) + 1);
  const categoryBreakdown: CategoryCount[] = Array.from(counts.entries())
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count);

  const recentNotes = [...notes].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 5);

  return {
    totalNotes: notes.length,
    totalTasks,
    openTasks,
    completedTasks,
    completionPct,
    overdue,
    dueToday,
    dueThisWeek,
    highPriorityOpen,
    streak,
    categoryBreakdown,
    recentNotes,
  };
}
