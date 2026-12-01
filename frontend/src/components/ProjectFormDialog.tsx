import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { createProject, updateProject } from '../api/projects';
import { errorMessage } from '../api/client';
import type { Project, ProjectPayload, UserSummary } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { useFeedback } from '../components/FeedbackProvider';
import { fullName, isoDateAfterDays, todayIso } from '../utils';

interface ProjectFormDialogProps {
  open: boolean;
  project?: Project | null;
  directory?: UserSummary[];
  onClose: () => void;
  onSaved: (project: Project) => void;
}

interface FormState {
  name: string;
  description: string;
  startDate: string;
  dueDate: string;
  managerId: string;
}

const EMPTY_FORM: FormState = {
  name: '',
  description: '',
  startDate: todayIso(),
  dueDate: isoDateAfterDays(30),
  managerId: '',
};

export function ProjectFormDialog({ open, project, directory = [], onClose, onSaved }: ProjectFormDialogProps) {
  const { user } = useAuth();
  const feedback = useFeedback();
  const isAdmin = user?.role === 'ADMIN';
  const editing = Boolean(project);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    if (project) {
      setForm({
        name: project.name,
        description: project.description,
        startDate: project.startDate,
        dueDate: project.dueDate,
        managerId: `${project.manager.id}`,
      });
    } else {
      setForm(EMPTY_FORM);
    }
    setError(null);
  }, [open, project]);

  const update = (field: keyof FormState, value: string) => {
    setForm((previous) => ({ ...previous, [field]: value }));
  };

  const managerOptions = directory.filter((item) => item.role === 'ADMIN' || item.role === 'PROJECT_MANAGER');

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form.name.trim() || !form.description.trim()) {
      setError('Le nom et la description sont obligatoires.');
      return;
    }
    if (!form.startDate || !form.dueDate) {
      setError('Les dates de début et de fin sont obligatoires.');
      return;
    }
    if (form.dueDate < form.startDate) {
      setError('La date limite doit être postérieure ou égale à la date de début.');
      return;
    }
    const payload: ProjectPayload = {
      name: form.name.trim(),
      description: form.description.trim(),
      startDate: form.startDate,
      dueDate: form.dueDate,
      projectManagerId: isAdmin && form.managerId ? Number(form.managerId) : null,
    };

    setBusy(true);
    setError(null);
    try {
      const saved = project ? await updateProject(project.id, payload) : await createProject(payload);
      feedback.success(editing ? 'Projet mis à jour.' : 'Projet créé avec succès.');
      onSaved(saved);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{editing ? 'Modifier le projet' : 'Nouveau projet'}</DialogTitle>
      <DialogContent>
        <Stack component="form" id="project-form" spacing={2} onSubmit={handleSubmit} sx={{ pt: 1 }}>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField
            label="Nom du projet"
            value={form.name}
            onChange={(event) => update('name', event.target.value)}
            required
            fullWidth
            autoFocus
          />
          <TextField
            label="Description"
            value={form.description}
            onChange={(event) => update('description', event.target.value)}
            required
            fullWidth
            multiline
            minRows={3}
          />
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              label="Date de début"
              type="date"
              value={form.startDate}
              onChange={(event) => update('startDate', event.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
              fullWidth
            />
            <TextField
              label="Date limite"
              type="date"
              value={form.dueDate}
              onChange={(event) => update('dueDate', event.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
              fullWidth
            />
          </Stack>
          {isAdmin && (
            <TextField
              select
              label="Chef de projet"
              value={form.managerId}
              onChange={(event) => update('managerId', event.target.value)}
              helperText="Si aucun chef n'est choisi, vous serez désigné chef de projet."
              fullWidth
            >
              <MenuItem value="">Moi-même ({fullName(user)})</MenuItem>
              {managerOptions
                .filter((option) => option.id !== user?.id)
                .map((option) => (
                  <MenuItem key={option.id} value={`${option.id}`}>
                    {fullName(option)} — {option.email}
                  </MenuItem>
                ))}
            </TextField>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={busy} color="inherit">
          Annuler
        </Button>
        <Button type="submit" form="project-form" variant="contained" disabled={busy}>
          {busy ? 'Enregistrement…' : editing ? 'Enregistrer' : 'Créer le projet'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
