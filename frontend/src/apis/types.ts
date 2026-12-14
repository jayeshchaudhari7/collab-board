export interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  role: "Admin" | "Member";
}

export interface WorkspaceMember {
  userId: string;
  role: "Admin" | "Member";
}

export interface Workspace {
  _id: string;
  name: string;
  description: string;
  members: WorkspaceMember[];
  createdBy: string;
}

export type TaskStatus = "todo" | "in_progress" | "review" | "done";
export type TaskPriority = "low" | "medium" | "high";

export interface Task {
  _id: string;
  workspaceId: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  labels: string[];
  assignees: Array<{ _id: string; name: string; avatarUrl?: string | null } | string>;
  dueDate: string | null;
  createdAt: string;
}

export interface ChatMessage {
  _id: string;
  text: string;
  createdAt: string;
  senderId: { _id: string; name: string; avatarUrl?: string | null };
}

export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}
