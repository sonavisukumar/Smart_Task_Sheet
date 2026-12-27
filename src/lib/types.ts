export const STATUSES = ["pending", "in_progress", "blocked", "completed"] as const;
export const PRIORITIES = ["critical", "high", "medium", "low"] as const;
export type Status = (typeof STATUSES)[number];
export type Priority = (typeof PRIORITIES)[number];

export const STATUS_LABEL: Record<Status, string> = {
  pending: "Pending",
  in_progress: "In progress",
  blocked: "Blocked",
  completed: "Completed",
};
export const PRIORITY_LABEL: Record<Priority, string> = {
  critical: "Critical",
  high: "High",
  medium: "Medium",
  low: "Low",
};

/** Suggestions only: category is free text, so a new one can be typed at any time. */
export const CATEGORY_SUGGESTIONS = [
  "Ad hoc analysis",
  "Client request",
  "Dashboard",
  "Data pipeline",
  "Data validation",
  "Documentation",
  "Meeting follow-up",
  "Reporting",
];

export type Workspace = { id: string; owner_id: string; name: string };

export type Client = {
  id: string;
  workspace_id: string;
  name: string;
  description: string;
  notes: string;
  is_active: boolean;
  is_sample: boolean;
  created_at: string;
  updated_at: string;
};

export type Member = {
  id: string;
  workspace_id: string;
  name: string;
  role: string;
  is_active: boolean;
  is_sample: boolean;
  created_at: string;
  updated_at: string;
};

export type Task = {
  id: string;
  workspace_id: string;
  title: string;
  description: string;
  notes: string;
  category: string;
  client_id: string;
  assignee_id: string | null;
  status: Status;
  priority: Priority;
  /** YYYY-MM-DD, no time zone */
  due_date: string | null;
  completed_at: string | null;
  is_sample: boolean;
  created_at: string;
  updated_at: string;
};

export type TaskInput = Pick<Task, "title" | "client_id"> &
  Partial<
    Pick<Task, "description" | "notes" | "category" | "assignee_id" | "status" | "priority" | "due_date">
  >;
export type TaskPatch = Partial<TaskInput>;

export type Comment = { id: string; task_id: string; body: string; created_at: string };
export type Activity = {
  id: number;
  task_id: string;
  field: string;
  old_value: string | null;
  new_value: string | null;
  created_at: string;
};
