import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useAuth } from '../auth/AuthContext';
import { AuthShell } from '../components/AuthShell';
import { errorMessage } from '../api/client';

interface FormErrors {
  firstName?: string;
  lastName?: string;
  email?: string;
  password?: string;
  confirm?: string;
}

export function RegisterPage() {
  const navigate = useNavigate();
  const { register } = useAuth();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const validate = (): boolean => {
    const next: FormErrors = {};
    if (!firstName.trim()) {
      next.firstName = 'Le prénom est obligatoire.';
    }
    if (!lastName.trim()) {
      next.lastName = 'Le nom est obligatoire.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = 'Adresse e-mail invalide.';
    }
    if (password.length < 8) {
      next.password = 'Le mot de passe doit contenir au moins 8 caractères.';
    } else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      next.password = 'Le mot de passe doit contenir au moins une lettre et un chiffre.';
    }
    if (confirm !== password) {
      next.confirm = 'Les mots de passe ne correspondent pas.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (!validate()) {
      return;
    }
    setBusy(true);
    try {
      await register({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        password,
      });
      navigate('/', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Créer un compte"
      subtitle="Les nouveaux comptes sont créés avec le rôle Développeur."
    >
      <Box component="form" onSubmit={handleSubmit} noValidate>
        <Stack spacing={2}>
          {error && <Alert severity="error">{error}</Alert>}
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              label="Prénom"
              value={firstName}
              onChange={(event) => setFirstName(event.target.value)}
              error={Boolean(errors.firstName)}
              helperText={errors.firstName}
              autoComplete="given-name"
              fullWidth
            />
            <TextField
              label="Nom"
              value={lastName}
              onChange={(event) => setLastName(event.target.value)}
              error={Boolean(errors.lastName)}
              helperText={errors.lastName}
              autoComplete="family-name"
              fullWidth
            />
          </Stack>
          <TextField
            label="Adresse e-mail"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            error={Boolean(errors.email)}
            helperText={errors.email}
            autoComplete="email"
            fullWidth
          />
          <TextField
            label="Mot de passe"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            error={Boolean(errors.password)}
            helperText={errors.password ?? '8 caractères minimum, avec au moins une lettre et un chiffre.'}
            autoComplete="new-password"
            fullWidth
          />
          <TextField
            label="Confirmer le mot de passe"
            type="password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            error={Boolean(errors.confirm)}
            helperText={errors.confirm}
            autoComplete="new-password"
            fullWidth
          />
          <Button type="submit" variant="contained" size="large" disabled={busy} fullWidth>
            {busy ? 'Création…' : "S'inscrire"}
          </Button>
        </Stack>
      </Box>

      <Typography variant="body2" color="text.secondary" sx={{ mt: 2.5, textAlign: 'center' }}>
        Déjà un compte ?{' '}
        <Link component={RouterLink} to="/login" sx={{ fontWeight: 600 }}>
          Se connecter
        </Link>
      </Typography>
    </AuthShell>
  );
}
