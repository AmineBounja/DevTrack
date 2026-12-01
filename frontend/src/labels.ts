import type { ProjectStatus, Role, TaskPriority, TaskStatus } from './api/types';

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: 'Administrateur',
  PROJECT_MANAGER: 'Chef de projet',
  DEVELOPER: 'Développeur',
};

export const ROLE_COLORS: Record<Role, string> = {
  ADMIN: '#7C3AED',
  PROJECT_MANAGER: '#2563EB',
  DEVELOPER: '#0F766E',
};

export const PRIORITY_LABELS: Record<TaskPriority, string> = {
  LOW: 'Basse',
  MEDIUM: 'Moyenne',
  HIGH: 'Haute',
  CRITICAL: 'Critique',
};

export const PRIORITY_STYLES: Record<TaskPriority, { bg: string; color: string }> = {
  LOW: { bg: '#F1F5F9', color: '#475569' },
  MEDIUM: { bg: '#DBEAFE', color: '#1D4ED8' },
  HIGH: { bg: '#FEF3C7', color: '#B45309' },
  CRITICAL: { bg: '#FEE2E2', color: '#B91C1C' },
};

export const PRIORITY_ORDER: TaskPriority[] = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

export const STATUS_LABELS: Record<TaskStatus, string> = {
  TODO: 'À faire',
  IN_PROGRESS: 'En cours',
  IN_REVIEW: 'En révision',
  DONE: 'Terminée',
};

export const STATUS_STYLES: Record<TaskStatus, { bg: string; color: string; accent: string }> = {
  TODO: { bg: '#F1F5F9', color: '#475569', accent: '#94A3B8' },
  IN_PROGRESS: { bg: '#DBEAFE', color: '#1D4ED8', accent: '#3B82F6' },
  IN_REVIEW: { bg: '#EDE9FE', color: '#6D28D9', accent: '#8B5CF6' },
  DONE: { bg: '#DCFCE7', color: '#15803D', accent: '#22C55E' },
};

export const STATUS_ORDER: TaskStatus[] = ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'];

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  ACTIVE: 'Actif',
  COMPLETED: 'Terminé',
  OVERDUE: 'En retard',
};

export const PROJECT_STATUS_STYLES: Record<ProjectStatus, { bg: string; color: string }> = {
  ACTIVE: { bg: '#DBEAFE', color: '#1D4ED8' },
  COMPLETED: { bg: '#DCFCE7', color: '#15803D' },
  OVERDUE: { bg: '#FEE2E2', color: '#B91C1C' },
};
