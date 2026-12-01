import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import LoginIcon from '@mui/icons-material/Login';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useAuth } from '../auth/AuthContext';
import { AuthShell } from '../components/AuthShell';
import { errorMessage } from '../api/client';
import type { Role } from '../api/types';
import { ROLE_COLORS, ROLE_LABELS } from '../labels';

const DEMO_ACCOUNTS: { role: Role; email: string; password: string }[] = [
  { role: 'ADMIN', email: 'admin@devtrack.local', password: 'Admin@12345' },
  { role: 'PROJECT_MANAGER', email: 'manager@devtrack.local', password: 'Manager@12345' },
  { role: 'DEVELOPER', email: 'lina@devtrack.local', password: 'Lina@12345' },
  { role: 'DEVELOPER', email: 'sam@devtrack.local', password: 'Sam@12345' },
  { role: 'DEVELOPER', email: 'nora@devtrack.local', password: 'Nora@12345' },
];

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const [email, setEmail] = useState('admin@devtrack.local');
  const [password, setPassword] = useState('Admin@12345');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const from = (location.state as { from?: string } | null)?.from ?? '/';

  const authenticate = async (targetEmail: string, targetPassword: string) => {
    setBusy(true);
    setError(null);
    try {
      await login(targetEmail.trim(), targetPassword);
      navigate(from.startsWith('/login') ? '/' : from, { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void authenticate(email, password);
  };

  const quickLogin = (account: (typeof DEMO_ACCOUNTS)[number]) => {
    setEmail(account.email);
    setPassword(account.password);
    void authenticate(account.email, account.password);
  };

  return (
    <AuthShell title="Connexion" subtitle="Accédez à votre espace de travail DevTrack.">
      <Box component="form" onSubmit={handleSubmit} noValidate>
        <Stack spacing={2}>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField
            label="Adresse e-mail"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            required
            fullWidth
          />
          <TextField
            label="Mot de passe"
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            required
            fullWidth
            slotProps={{
              input: {
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      onClick={() => setShowPassword((previous) => !previous)}
                      edge="end"
                      aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                    >
                      {showPassword ? <VisibilityOffIcon /> : <VisibilityIcon />}
                    </IconButton>
                  </InputAdornment>
                ),
              },
            }}
          />
          <Button type="submit" variant="contained" size="large" disabled={busy} fullWidth>
            {busy ? 'Connexion…' : 'Se connecter'}
          </Button>
        </Stack>
      </Box>

      <Typography variant="body2" color="text.secondary" sx={{ mt: 2.5, textAlign: 'center' }}>
        Pas encore de compte ?{' '}
        <Link component={RouterLink} to="/register" sx={{ fontWeight: 600 }}>
          Créer un compte
        </Link>
      </Typography>

      <Divider sx={{ my: 2.5 }}>Connexion rapide (démo)</Divider>
      <Stack spacing={0.85}>
        {DEMO_ACCOUNTS.map((account) => (
          <Box
            key={account.email}
            component="button"
            type="button"
            disabled={busy}
            onClick={() => quickLogin(account)}
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 1,
              width: '100%',
              border: '1px solid',
              borderColor: 'divider',
              borderRadius: 2,
              bgcolor: 'background.paper',
              px: 1.5,
              py: 1,
              cursor: busy ? 'wait' : 'pointer',
              textAlign: 'left',
              fontFamily: 'inherit',
              transition: 'all 0.15s ease',
              '&:hover': { borderColor: 'primary.main', bgcolor: '#F8FAFF' },
            }}
          >
            <Box sx={{ minWidth: 0 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.25 }}>
                <Chip
                  size="small"
                  label={ROLE_LABELS[account.role]}
                  sx={{
                    height: 19,
                    fontSize: 10.5,
                    bgcolor: `${ROLE_COLORS[account.role]}14`,
                    color: ROLE_COLORS[account.role],
                  }}
                />
              </Box>
              <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
                {account.email}
              </Typography>
            </Box>
            <LoginIcon fontSize="small" color="action" />
          </Box>
        ))}
      </Stack>
    </AuthShell>
  );
}
