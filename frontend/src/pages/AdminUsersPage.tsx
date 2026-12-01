import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import AddIcon from '@mui/icons-material/Add';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import GroupOutlinedIcon from '@mui/icons-material/GroupOutlined';
import SearchIcon from '@mui/icons-material/Search';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import LinearProgress from '@mui/material/LinearProgress';
import MenuItem from '@mui/material/MenuItem';
import Pagination from '@mui/material/Pagination';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { createUser, listUsers, updateUser } from '../api/users';
import { errorMessage } from '../api/client';
import type { Page, Role, User } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { EmptyState } from '../components/EmptyState';
import { EntityAvatar } from '../components/EntityAvatar';
import { useFeedback } from '../components/FeedbackProvider';
import { SectionLoader } from '../components/Loaders';
import { PageHeader } from '../components/PageHeader';
import { ROLE_COLORS, ROLE_LABELS } from '../labels';
import { formatDate, searchAware } from '../utils';

const PAGE_SIZE = 10;
const ROLE_OPTIONS: Role[] = ['ADMIN', 'PROJECT_MANAGER', 'DEVELOPER'];

function RoleChip({ role }: { role: Role }) {
  return (
    <Chip
      size="small"
      label={ROLE_LABELS[role]}
      sx={{ bgcolor: `${ROLE_COLORS[role]}14`, color: ROLE_COLORS[role], fontWeight: 700 }}
    />
  );
}

interface CreateUserDialogProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

function CreateUserDialog({ open, onClose, onSaved }: CreateUserDialogProps) {
  const feedback = useFeedback();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>('DEVELOPER');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    setFirstName('');
    setLastName('');
    setEmail('');
    setPassword('');
    setRole('DEVELOPER');
    setError(null);
  }, [open]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!firstName.trim() || !lastName.trim() || !email.trim()) {
      setError('Le prénom, le nom et l’e-mail sont obligatoires.');
      return;
    }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      setError('Le mot de passe doit contenir au moins 8 caractères, une lettre et un chiffre.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await createUser({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        password,
        role,
      });
      feedback.success('Utilisateur créé.');
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Nouvel utilisateur</DialogTitle>
      <DialogContent>
        <Stack component="form" id="create-user-form" spacing={2} onSubmit={submit} sx={{ pt: 1 }}>
          {error && <Alert severity="error">{error}</Alert>}
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField label="Prénom" value={firstName} onChange={(event) => setFirstName(event.target.value)} required fullWidth />
            <TextField label="Nom" value={lastName} onChange={(event) => setLastName(event.target.value)} required fullWidth />
          </Stack>
          <TextField
            label="Adresse e-mail"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            fullWidth
          />
          <TextField
            label="Mot de passe"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            helperText="8 caractères minimum, avec au moins une lettre et un chiffre."
            required
            fullWidth
          />
          <TextField select label="Rôle" value={role} onChange={(event) => setRole(event.target.value as Role)} fullWidth>
            {ROLE_OPTIONS.map((option) => (
              <MenuItem key={option} value={option}>
                {ROLE_LABELS[option]}
              </MenuItem>
            ))}
          </TextField>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={busy} color="inherit">
          Annuler
        </Button>
        <Button type="submit" form="create-user-form" variant="contained" disabled={busy}>
          {busy ? 'Création…' : 'Créer'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

interface EditUserDialogProps {
  user: User | null;
  currentUserId?: number;
  onClose: () => void;
  onSaved: () => void;
}

function EditUserDialog({ user, currentUserId, onClose, onSaved }: EditUserDialogProps) {
  const feedback = useFeedback();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [role, setRole] = useState<Role>('DEVELOPER');
  const [enabled, setEnabled] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isSelf = Boolean(user && user.id === currentUserId);

  useEffect(() => {
    if (!user) {
      return;
    }
    setFirstName(user.firstName);
    setLastName(user.lastName);
    setRole(user.role);
    setEnabled(user.enabled);
    setError(null);
  }, [user]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user) {
      return;
    }
    if (!firstName.trim() || !lastName.trim()) {
      setError('Le prénom et le nom sont obligatoires.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await updateUser(user.id, {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        role,
        enabled,
      });
      feedback.success('Utilisateur mis à jour.');
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={Boolean(user)} onClose={busy ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Modifier l'utilisateur</DialogTitle>
      <DialogContent>
        <Stack component="form" id="edit-user-form" spacing={2} onSubmit={submit} sx={{ pt: 1 }}>
          {error && <Alert severity="error">{error}</Alert>}
          {isSelf && (
            <Alert severity="info">
              Vous ne pouvez pas retirer votre propre rôle administrateur ni désactiver votre compte.
            </Alert>
          )}
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField label="Prénom" value={firstName} onChange={(event) => setFirstName(event.target.value)} fullWidth />
            <TextField label="Nom" value={lastName} onChange={(event) => setLastName(event.target.value)} fullWidth />
          </Stack>
          <TextField label="Adresse e-mail" value={user?.email ?? ''} disabled fullWidth />
          <TextField
            select
            label="Rôle"
            value={role}
            onChange={(event) => setRole(event.target.value as Role)}
            disabled={isSelf}
            fullWidth
          >
            {ROLE_OPTIONS.map((option) => (
              <MenuItem key={option} value={option}>
                {ROLE_LABELS[option]}
              </MenuItem>
            ))}
          </TextField>
          <FormControlLabel
            control={
              <Switch
                checked={enabled}
                onChange={(event) => setEnabled(event.target.checked)}
                disabled={isSelf}
              />
            }
            label={enabled ? 'Compte actif' : 'Compte désactivé'}
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={busy} color="inherit">
          Annuler
        </Button>
        <Button type="submit" form="edit-user-form" variant="contained" disabled={busy}>
          {busy ? 'Enregistrement…' : 'Enregistrer'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const [data, setData] = useState<Page<User> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | Role>('ALL');
  const [page, setPage] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<User | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(
        await listUsers({
          search: searchAware(appliedSearch),
          role: roleFilter === 'ALL' ? undefined : roleFilter,
          page,
          size: PAGE_SIZE,
        }),
      );
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [appliedSearch, roleFilter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setAppliedSearch(search);
      setPage(0);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setPage(0);
  }, [roleFilter]);

  const handleSaved = () => {
    setCreateOpen(false);
    setEditTarget(null);
    if (page !== 0) {
      setPage(0);
    } else {
      void load();
    }
  };

  const filtersActive = appliedSearch.trim() !== '' || roleFilter !== 'ALL';

  return (
    <>
      <PageHeader
        title="Utilisateurs"
        subtitle="Gestion des comptes et des rôles de la plateforme."
        actions={
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setCreateOpen(true)}>
            Nouvel utilisateur
          </Button>
        }
      />

      <Paper sx={{ p: 2, mb: 2.5, border: '1px solid', borderColor: 'divider' }}>
        <Box
          sx={{
            display: 'grid',
            gap: 1.5,
            gridTemplateColumns: { xs: '1fr', sm: 'minmax(0, 2fr) minmax(0, 1fr)' },
          }}
        >
          <TextField
            placeholder="Rechercher par nom ou e-mail…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon fontSize="small" />
                  </InputAdornment>
                ),
              },
            }}
          />
          <TextField
            select
            label="Rôle"
            value={roleFilter}
            onChange={(event) => setRoleFilter(event.target.value as 'ALL' | Role)}
          >
            <MenuItem value="ALL">Tous les rôles</MenuItem>
            {ROLE_OPTIONS.map((role) => (
              <MenuItem key={role} value={role}>
                {ROLE_LABELS[role]}
              </MenuItem>
            ))}
          </TextField>
        </Box>
      </Paper>

      {error && (
        <Alert
          severity="error"
          sx={{ mb: 2 }}
          action={
            <Button color="inherit" size="small" onClick={() => void load()}>
              Réessayer
            </Button>
          }
        >
          {error}
        </Alert>
      )}

      {loading && !data ? (
        <SectionLoader label="Chargement des utilisateurs…" />
      ) : data && data.content.length === 0 ? (
        <EmptyState
          icon={<GroupOutlinedIcon />}
          title="Aucun utilisateur trouvé"
          description={filtersActive ? 'Modifiez vos critères de recherche.' : 'Créez un premier compte utilisateur.'}
          action={
            !filtersActive ? (
              <Button variant="contained" startIcon={<AddIcon />} onClick={() => setCreateOpen(true)}>
                Créer un utilisateur
              </Button>
            ) : undefined
          }
        />
      ) : (
        data && (
          <Paper sx={{ border: '1px solid', borderColor: 'divider', overflow: 'hidden' }}>
            {loading && <LinearProgress />}
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Utilisateur</TableCell>
                    <TableCell>Rôle</TableCell>
                    <TableCell>Statut</TableCell>
                    <TableCell>Créé le</TableCell>
                    <TableCell align="right">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {data.content.map((row) => (
                    <TableRow key={row.id} hover>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                          <EntityAvatar firstName={row.firstName} lastName={row.lastName} id={row.id} size={34} />
                          <Box sx={{ minWidth: 0 }}>
                            <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
                              {row.firstName} {row.lastName}
                              {row.id === currentUser?.id && (
                                <Chip size="small" label="Vous" sx={{ ml: 1, height: 20 }} />
                              )}
                            </Typography>
                            <Typography variant="caption" color="text.secondary" noWrap>
                              {row.email}
                            </Typography>
                          </Box>
                        </Box>
                      </TableCell>
                      <TableCell>
                        <RoleChip role={row.role} />
                      </TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          label={row.enabled ? 'Actif' : 'Désactivé'}
                          color={row.enabled ? 'success' : 'default'}
                          variant="outlined"
                        />
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">{formatDate(row.createdAt)}</Typography>
                      </TableCell>
                      <TableCell align="right">
                        <Tooltip title="Modifier">
                          <IconButton size="small" onClick={() => setEditTarget(row)}>
                            <EditOutlinedIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
            {data.totalPages > 1 && (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
                <Pagination count={data.totalPages} page={page + 1} onChange={(_, value) => setPage(value - 1)} color="primary" />
              </Box>
            )}
          </Paper>
        )
      )}

      <CreateUserDialog open={createOpen} onClose={() => setCreateOpen(false)} onSaved={handleSaved} />
      <EditUserDialog
        user={editTarget}
        currentUserId={currentUser?.id}
        onClose={() => setEditTarget(null)}
        onSaved={handleSaved}
      />
    </>
  );
}
