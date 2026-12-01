import type { ReactNode } from 'react';
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';

const FEATURES = [
  'Projets, équipes et tâches centralisés',
  'Tableau Kanban interactif avec glisser-déposer',
  'Statistiques et charge de travail en temps réel',
];

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function AuthShell({ title, subtitle, children }: AuthShellProps) {
  return (
    <Box sx={{ minHeight: '100vh', display: 'flex' }}>
      <Box
        sx={{
          flex: 1,
          display: { xs: 'none', md: 'flex' },
          flexDirection: 'column',
          justifyContent: 'space-between',
          p: 6,
          color: '#E2E8F0',
          background:
            'radial-gradient(circle at 20% 10%, rgba(99,102,241,0.35), transparent 45%), radial-gradient(circle at 80% 80%, rgba(14,165,233,0.25), transparent 50%), #0F172A',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Box
            sx={{
              width: 44,
              height: 44,
              borderRadius: 2,
              background: 'linear-gradient(135deg, #6366F1 0%, #0EA5E9 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 800,
              fontSize: 22,
              color: '#fff',
            }}
          >
            D
          </Box>
          <Box>
            <Typography sx={{ fontWeight: 800, fontSize: 20, color: '#F8FAFC', lineHeight: 1.1 }}>
              DevTrack
            </Typography>
            <Typography sx={{ fontSize: 12, color: '#94A3B8' }}>Gestion de projets informatiques</Typography>
          </Box>
        </Box>

        <Box sx={{ maxWidth: 480 }}>
          <Typography sx={{ fontSize: 40, fontWeight: 800, lineHeight: 1.15, color: '#F8FAFC' }}>
            Pilotez vos projets,
            <br />
            du sprint à la livraison.
          </Typography>
          <Typography sx={{ mt: 2, color: '#94A3B8', fontSize: 15.5 }}>
            Une plateforme unique pour organiser vos projets, suivre vos tâches et animer votre équipe.
          </Typography>
          <Box sx={{ mt: 4, display: 'flex', flexDirection: 'column', gap: 1.75 }}>
            {FEATURES.map((feature) => (
              <Box key={feature} sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <CheckCircleOutlinedIcon sx={{ color: '#818CF8', fontSize: 20 }} />
                <Typography sx={{ color: '#CBD5E1', fontSize: 14.5 }}>{feature}</Typography>
              </Box>
            ))}
          </Box>
        </Box>

        <Typography sx={{ fontSize: 12, color: '#64748B' }}>
          Spring Boot 3 · React 19 · PostgreSQL
        </Typography>
      </Box>

      <Box
        sx={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          p: { xs: 2, md: 5 },
          bgcolor: 'background.default',
        }}
      >
        <Paper sx={{ width: '100%', maxWidth: 440, p: { xs: 3, md: 4.5 }, borderRadius: 3 }}>
          <Box sx={{ display: { xs: 'flex', md: 'none' }, alignItems: 'center', gap: 1.25, mb: 3 }}>
            <Box
              sx={{
                width: 36,
                height: 36,
                borderRadius: 2,
                background: 'linear-gradient(135deg, #6366F1 0%, #0EA5E9 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 800,
                color: '#fff',
              }}
            >
              D
            </Box>
            <Typography sx={{ fontWeight: 800, fontSize: 18 }}>DevTrack</Typography>
          </Box>
          <Typography variant="h1" sx={{ fontSize: 26, mb: 0.5 }}>
            {title}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            {subtitle}
          </Typography>
          {children}
        </Paper>
      </Box>
    </Box>
  );
}
