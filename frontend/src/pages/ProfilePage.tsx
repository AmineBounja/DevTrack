import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import BadgeOutlinedIcon from '@mui/icons-material/BadgeOutlined';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { changePassword, updateProfile } from '../api/users';
import { errorMessage } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { EntityAvatar } from '../components/EntityAvatar';
import { useFeedback } from '../components/FeedbackProvider';
import { PageHeader } from '../components/PageHeader';
import { ROLE_COLORS, ROLE_LABELS } from '../labels';
import { formatDate } from '../utils';

const ROLE_DESCRIPTIONS: Record<string, string> = {
  ADMIN:
    "Accès global : gestion des utilisateurs, de tous les projets et de toutes les tâches de la plateforme.",
  PROJECT_MANAGER:
    "Création et pilotage de vos projets : gestion de l'équipe, des tâches et du tableau Kanban.",
  DEVELOPER:
    'Consultation des projets dont vous êtes membre et mise à jour des tâches qui vous sont assignées.',
};

export function ProfilePage() {
  const { user, refresh } = useAuth();
  const feedback = useFeedback();

  const [firstName, setFirstName] = useState(user?.firstName ?? '');
  const [lastName, setLastName] = useState(user?.lastName ?? '');
  const [profileError, setProfileError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (user) {
      setFirstName(user.firstName);
      setLastName(user.lastName);
    }
  }, [user]);

  if (!user) {
    return null;
  }

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!firstName.trim() || !lastName.trim()) {
      setProfileError('Le prénom et le nom sont obligatoires.');
      return;
    }
    setSavingProfile(true);
    setProfileError(null);
    try {
      await updateProfile(firstName.trim(), lastName.trim());
      await refresh();
      feedback.success('Profil mis à jour.');
    } catch (err) {
      setProfileError(errorMessage(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const savePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!currentPassword) {
      setPasswordError('Le mot de passe actuel est obligatoire.');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('Le nouveau mot de passe doit contenir au moins 8 caractères.');
      return;
    }
    if (!/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      setPasswordError('Le nouveau mot de passe doit contenir au moins une lettre et un chiffre.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('La confirmation ne correspond pas au nouveau mot de passe.');
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError("Le nouveau mot de passe doit être différent de l'ancien.");
      return;
    }
    setSavingPassword(true);
    setPasswordError(null);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      feedback.success('Mot de passe modifié.');
    } catch (err) {
      setPasswordError(errorMessage(err));
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <>
      <PageHeader title="Mon profil" subtitle="Gérez vos informations personnelles et votre mot de passe." />

      <Paper sx={{ p: 3, mb: 3, border: '1px solid', borderColor: 'divider' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2.5, flexWrap: 'wrap' }}>
          <EntityAvatar firstName={user.firstName} lastName={user.lastName} id={user.id} size={64} />
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="h2" sx={{ fontSize: '1.4rem' }}>
              {user.firstName} {user.lastName}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {user.email}
            </Typography>
            <Stack direction="row" spacing={1} sx={{ mt: 1, flexWrap: 'wrap' }}>
              <Chip
                size="small"
                label={ROLE_LABELS[user.role]}
                sx={{ bgcolor: `${ROLE_COLORS[user.role]}16`, color: ROLE_COLORS[user.role], fontWeight: 700 }}
              />
              <Chip size="small" label={user.enabled ? 'Compte actif' : 'Compte désactivé'} color={user.enabled ? 'success' : 'default'} variant="outlined" />
              <Chip size="small" label={`Membre depuis le ${formatDate(user.createdAt)}`} variant="outlined" />
            </Stack>
          </Box>
        </Box>
      </Paper>

      <Box
        sx={{
          display: 'grid',
          gap: 2.5,
          gridTemplateColumns: { xs: '1fr', lg: 'repeat(2, minmax(0, 1fr))' },
        }}
      >
        <Paper sx={{ p: 3, border: '1px solid', borderColor: 'divider' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
            <BadgeOutlinedIcon color="primary" />
            <Typography variant="h3">Informations personnelles</Typography>
          </Box>
          <Box component="form" onSubmit={saveProfile} noValidate>
            <Stack spacing={2}>
              {profileError && <Alert severity="error">{profileError}</Alert>}
              <TextField
                label="Prénom"
                value={firstName}
                onChange={(event) => setFirstName(event.target.value)}
                autoComplete="given-name"
                fullWidth
              />
              <TextField
                label="Nom"
                value={lastName}
                onChange={(event) => setLastName(event.target.value)}
                autoComplete="family-name"
                fullWidth
              />
              <TextField label="Adresse e-mail" value={user.email} disabled fullWidth helperText="L'adresse e-mail ne peut pas être modifiée." />
              <Button type="submit" variant="contained" disabled={savingProfile} sx={{ alignSelf: 'flex-start' }}>
                {savingProfile ? 'Enregistrement…' : 'Enregistrer'}
              </Button>
            </Stack>
          </Box>
        </Paper>

        <Paper sx={{ p: 3, border: '1px solid', borderColor: 'divider' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
            <LockOutlinedIcon color="primary" />
            <Typography variant="h3">Sécurité</Typography>
          </Box>
          <Box component="form" onSubmit={savePassword} noValidate>
            <Stack spacing={2}>
              {passwordError && <Alert severity="error">{passwordError}</Alert>}
              <TextField
                label="Mot de passe actuel"
                type="password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                autoComplete="current-password"
                fullWidth
              />
              <TextField
                label="Nouveau mot de passe"
                type="password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                autoComplete="new-password"
                helperText="8 caractères minimum, avec au moins une lettre et un chiffre."
                fullWidth
              />
              <TextField
                label="Confirmer le nouveau mot de passe"
                type="password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                autoComplete="new-password"
                fullWidth
              />
              <Button type="submit" variant="contained" disabled={savingPassword} sx={{ alignSelf: 'flex-start' }}>
                {savingPassword ? 'Modification…' : 'Modifier le mot de passe'}
              </Button>
            </Stack>
          </Box>
        </Paper>

        <Paper sx={{ p: 3, border: '1px solid', borderColor: 'divider', gridColumn: { lg: '1 / -1' } }}>
          <Typography variant="h3" sx={{ mb: 1 }}>
            Vos permissions
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Rôle {ROLE_LABELS[user.role]} — {ROLE_DESCRIPTIONS[user.role]}
          </Typography>
          <Box
            sx={{
              display: 'grid',
              gap: 1.5,
              gridTemplateColumns: { xs: '1fr', md: 'repeat(3, minmax(0, 1fr))' },
            }}
          >
            {(['ADMIN', 'PROJECT_MANAGER', 'DEVELOPER'] as const).map((role) => (
              <Box
                key={role}
                sx={{
                  p: 2,
                  borderRadius: 2,
                  border: '1px solid',
                  borderColor: user.role === role ? 'primary.main' : 'divider',
                  bgcolor: user.role === role ? '#F5F6FF' : 'transparent',
                }}
              >
                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                  {ROLE_LABELS[role]}
                  {user.role === role && (
                    <Chip size="small" label="Votre rôle" color="primary" sx={{ ml: 1, height: 20 }} />
                  )}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {ROLE_DESCRIPTIONS[role]}
                </Typography>
              </Box>
            ))}
          </Box>
        </Paper>
      </Box>
    </>
  );
}
