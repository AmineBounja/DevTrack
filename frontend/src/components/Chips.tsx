import Chip from '@mui/material/Chip';
import type { ChipProps } from '@mui/material/Chip';
import type { ProjectStatus, TaskPriority, TaskStatus } from '../api/types';
import {
  PRIORITY_LABELS,
  PRIORITY_STYLES,
  PROJECT_STATUS_LABELS,
  PROJECT_STATUS_STYLES,
  STATUS_LABELS,
  STATUS_STYLES,
} from '../labels';

interface ChipStyleProps {
  size?: ChipProps['size'];
}

export function PriorityChip({ priority, size = 'small' }: ChipStyleProps & { priority: TaskPriority }) {
  const style = PRIORITY_STYLES[priority];
  return (
    <Chip
      label={PRIORITY_LABELS[priority]}
      size={size}
      sx={{ bgcolor: style.bg, color: style.color, fontWeight: 700 }}
    />
  );
}

export function StatusChip({ status, size = 'small' }: ChipStyleProps & { status: TaskStatus }) {
  const style = STATUS_STYLES[status];
  return (
    <Chip
      label={STATUS_LABELS[status]}
      size={size}
      sx={{ bgcolor: style.bg, color: style.color, fontWeight: 700 }}
    />
  );
}

export function ProjectStatusChip({ status, size = 'small' }: ChipStyleProps & { status: ProjectStatus }) {
  const style = PROJECT_STATUS_STYLES[status];
  return (
    <Chip
      label={PROJECT_STATUS_LABELS[status]}
      size={size}
      sx={{ bgcolor: style.bg, color: style.color, fontWeight: 700 }}
    />
  );
}
