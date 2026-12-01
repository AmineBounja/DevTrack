export type Role = 'ADMIN' | 'PROJECT_MANAGER' | 'DEVELOPER';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'DONE';
export type ProjectStatus = 'ACTIVE' | 'COMPLETED' | 'OVERDUE';

export interface UserSummary {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  role: Role;
}

export interface User extends UserSummary {
  enabled: boolean;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  tokenType: string;
  expiresIn: number;
  user: User;
}

export interface Project {
  id: number;
  name: string;
  description: string;
  startDate: string;
  dueDate: string;
  manager: UserSummary;
  memberCount: number;
  taskCount: number;
  doneTaskCount: number;
  progressPercent: number;
  status: ProjectStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Member extends UserSummary {
  taskCount: number;
  doneTaskCount: number;
  overdueTaskCount: number;
}

export interface Task {
  id: number;
  title: string;
  description: string;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string | null;
  projectId: number;
  projectName: string;
  assignee: UserSummary | null;
  createdAt: string;
  updatedAt: string;
}

export interface Comment {
  id: number;
  content: string;
  author: UserSummary;
  taskId: number;
  createdAt: string;
}

export interface Activity {
  type: string;
  message: string;
  taskId: number;
  taskTitle: string;
  actor: string;
  occurredAt: string;
}

export interface Dashboard {
  totalProjects: number;
  activeProjects: number;
  totalTasks: number;
  doneTasks: number;
  inProgressTasks: number;
  overdueTasks: number;
  tasksByStatus: Record<TaskStatus, number>;
  tasksByPriority: Record<TaskPriority, number>;
  recentActivities: Activity[];
}

export interface Page<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface ProblemDetail {
  title?: string;
  detail?: string;
  status?: number;
  errors?: Record<string, string>;
}

export interface ProjectPayload {
  name: string;
  description: string;
  startDate: string;
  dueDate: string;
  projectManagerId?: number | null;
}

export interface TaskPayload {
  title: string;
  description: string;
  priority: TaskPriority;
  dueDate: string | null;
  assigneeId: number | null;
  projectId: number;
}

export interface TaskUpdatePayload {
  title: string;
  description: string;
  dueDate: string | null;
  assigneeId: number | null;
}

export interface CreateUserPayload {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  role: Role;
}

export interface UpdateUserPayload {
  firstName: string;
  lastName: string;
  role: Role;
  enabled: boolean;
}
