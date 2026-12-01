import { api } from './client';
import type {
  Comment,
  Page,
  Task,
  TaskPayload,
  TaskPriority,
  TaskStatus,
  TaskUpdatePayload,
} from './types';

export interface TaskFilters {
  projectId?: number;
  status?: TaskStatus;
  priority?: TaskPriority;
  assigneeId?: number;
  search?: string;
  page?: number;
  size?: number;
  sort?: string;
}

export async function listTasks(filters: TaskFilters = {}): Promise<Page<Task>> {
  const { data } = await api.get<Page<Task>>('/tasks', { params: filters });
  return data;
}

export async function getTask(id: number): Promise<Task> {
  const { data } = await api.get<Task>(`/tasks/${id}`);
  return data;
}

export async function createTask(payload: TaskPayload): Promise<Task> {
  const { data } = await api.post<Task>('/tasks', payload);
  return data;
}

export async function updateTask(id: number, payload: TaskUpdatePayload): Promise<Task> {
  const { data } = await api.put<Task>(`/tasks/${id}`, payload);
  return data;
}

export async function deleteTask(id: number): Promise<void> {
  await api.delete(`/tasks/${id}`);
}

export async function changeTaskStatus(id: number, status: TaskStatus): Promise<Task> {
  const { data } = await api.patch<Task>(`/tasks/${id}/status`, { status });
  return data;
}

export async function changeTaskPriority(id: number, priority: TaskPriority): Promise<Task> {
  const { data } = await api.patch<Task>(`/tasks/${id}/priority`, { priority });
  return data;
}

export async function fetchComments(taskId: number): Promise<Comment[]> {
  const { data } = await api.get<Comment[]>(`/tasks/${taskId}/comments`);
  return data;
}

export async function addComment(taskId: number, content: string): Promise<Comment> {
  const { data } = await api.post<Comment>(`/tasks/${taskId}/comments`, { content });
  return data;
}

export async function updateComment(commentId: number, content: string): Promise<Comment> {
  const { data } = await api.put<Comment>(`/comments/${commentId}`, { content });
  return data;
}

export async function deleteComment(commentId: number): Promise<void> {
  await api.delete(`/comments/${commentId}`);
}
