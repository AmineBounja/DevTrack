import { api } from './client';
import type { Dashboard } from './types';

export async function fetchDashboard(): Promise<Dashboard> {
  const { data } = await api.get<Dashboard>('/dashboard');
  return data;
}
