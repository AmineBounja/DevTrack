import { api } from './client';
import type { Member, Page, Project, ProjectPayload } from './types';

export interface ProjectFilters {
  search?: string;
  page?: number;
  size?: number;
}

export async function listProjects(filters: ProjectFilters = {}): Promise<Page<Project>> {
  const { data } = await api.get<Page<Project>>('/projects', { params: filters });
  return data;
}

export async function getProject(id: number): Promise<Project> {
  const { data } = await api.get<Project>(`/projects/${id}`);
  return data;
}

export async function createProject(payload: ProjectPayload): Promise<Project> {
  const { data } = await api.post<Project>('/projects', payload);
  return data;
}

export async function updateProject(id: number, payload: ProjectPayload): Promise<Project> {
  const { data } = await api.put<Project>(`/projects/${id}`, payload);
  return data;
}

export async function deleteProject(id: number): Promise<void> {
  await api.delete(`/projects/${id}`);
}

export async function fetchMembers(projectId: number): Promise<Member[]> {
  const { data } = await api.get<Member[]>(`/projects/${projectId}/members`);
  return data;
}

export async function addMember(projectId: number, userId: number): Promise<Member> {
  const { data } = await api.post<Member>(`/projects/${projectId}/members`, { userId });
  return data;
}

export async function removeMember(projectId: number, userId: number): Promise<void> {
  await api.delete(`/projects/${projectId}/members/${userId}`);
}
