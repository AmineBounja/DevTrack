import Avatar from '@mui/material/Avatar';
import type { SxProps, Theme } from '@mui/material/styles';
import { initials } from '../utils';

const PALETTE = ['#4F46E5', '#0EA5E9', '#0F766E', '#B45309', '#BE185D', '#6D28D9'];

function colorFor(seed: string | number): string {
  const text = String(seed);
  let hash = 0;
  for (let index = 0; index < text.length; index += 1) {
    hash = (hash * 31 + text.charCodeAt(index)) % 997;
  }
  return PALETTE[hash % PALETTE.length];
}

interface EntityAvatarProps {
  firstName?: string;
  lastName?: string;
  id?: number;
  size?: number;
  sx?: SxProps<Theme>;
}

export function EntityAvatar({ firstName, lastName, id, size = 34, sx }: EntityAvatarProps) {
  return (
    <Avatar
      sx={{
        width: size,
        height: size,
        fontSize: size * 0.38,
        fontWeight: 700,
        bgcolor: colorFor(id ?? `${firstName ?? ''}${lastName ?? ''}`),
        ...sx,
      }}
    >
      {initials(firstName, lastName)}
    </Avatar>
  );
}
