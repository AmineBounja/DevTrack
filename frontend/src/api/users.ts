import { api } from './client';
import type {
  CreateUserPayload,
  Page,
  Role,
  UpdateUserPayload,
  User,
  UserSummary,
} from './types';

export interface UserFilters {
  search?: string;
  role?: Role;
  page?: number;
  size?: number;
}

export async function listUsers(filters: UserFilters): Promise<Page<User>> {
  const { data } = await api.get<Page<User>>('/users', { params: filters });
  return data;
}

export async function fetchDirectory(): Promise<UserSummary[]> {
  const { data } = await api.get<UserSummary[]>('/users/directory');
  return data;
}

export async function createUser(payload: CreateUserPayload): Promise<User> {
  const { data } = await api.post<User>('/users', payload);
  return data;
}

export async function updateUser(id: number, payload: UpdateUserPayload): Promise<User> {
  const { data } = await api.patch<User>(`/users/${id}`, payload);
  return data;
}

export async function updateProfile(firstName: string, lastName: string): Promise<User> {
  const { data } = await api.put<User>('/users/me', { firstName, lastName });
  return data;
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  await api.put('/users/me/password', { currentPassword, newPassword });
}
