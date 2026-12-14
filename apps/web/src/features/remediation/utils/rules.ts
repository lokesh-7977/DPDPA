export const TASK_STATUSES = ["todo", "in_progress", "done", "wont_do"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];
export const TASK_PRIORITIES = ["low", "medium", "high", "critical"] as const;

export const FINDING_STATUSES = ["open", "in_progress", "resolved", "accepted_risk", "false_positive"] as const;
export type FindingStatus = (typeof FINDING_STATUSES)[number];
export const SEVERITIES = ["info", "low", "medium", "high", "critical"] as const;

type Perms = { canWrite: boolean; canApprove: boolean };

const TASK_NEXT: Record<TaskStatus, readonly TaskStatus[]> = {
  todo: ["in_progress", "done", "wont_do"],
  in_progress: ["todo", "done", "wont_do"],
  done: ["todo"],
  wont_do: ["todo"],
};

/** Moves offered (apps/api domain/remediation.ts); "won't do" is a DPO / admin risk decision. */
export const taskTargets = (from: TaskStatus, p: Perms): TaskStatus[] =>
  p.canWrite ? TASK_NEXT[from].filter((to) => to !== "wont_do" || p.canApprove) : [];

export const taskNeedsNote = (to: TaskStatus): boolean => to === "wont_do";

/** Finding statuses a member may set (apps/api domain/findings.ts assertCanSetStatus). */
export const findingTargets = (p: Perms): FindingStatus[] =>
  p.canWrite
    ? FINDING_STATUSES.filter((s) => (s === "accepted_risk" || s === "false_positive" ? p.canApprove : true))
    : [];

export const findingNeedsNote = (s: FindingStatus): boolean => s === "accepted_risk" || s === "false_positive";
