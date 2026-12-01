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
import { fetchMembers } from '../api/projects';
import { changeTaskStatus, createTask, updateTask } from '../api/tasks';
import { errorMessage } from '../api/client';
import type { Member, Project, Task, TaskPayload, TaskPriority, TaskStatus } from '../api/types';
import { useFeedback } from '../components/FeedbackProvider';
import { PRIORITY_LABELS, PRIORITY_ORDER, STATUS_LABELS } from '../labels';
import { fullName } from '../utils';

interface TaskFormDialogProps {
  open: boolean;
  projectId?: number;
  projects?: Project[];
  members?: Member[];
  initialStatus?: TaskStatus;
  task?: Task | null;
  onClose: () => void;
  onSaved: (task: Task) => void;
}

interface FormState {
  projectId: string;
  title: string;
  description: string;
  priority: TaskPriority;
  dueDate: string;
  assigneeId: string;
}

const EMPTY_FORM: FormState = {
  projectId: '',
  title: '',
  description: '',
  priority: 'MEDIUM',
  dueDate: '',
  assigneeId: '',
};

export function TaskFormDialog({
  open,
  projectId,
  projects,
  members,
  initialStatus,
  task,
  onClose,
  onSaved,
}: TaskFormDialogProps) {
  const feedback = useFeedback();
  const editing = Boolean(task);
  const needsProjectPicker = !editing && !projectId && Boolean(projects && projects.length > 0);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [loadedMembers, setLoadedMembers] = useState<Member[]>(members ?? []);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    if (task) {
      setForm({
        projectId: `${task.projectId}`,
        title: task.title,
        description: task.description,
        priority: task.priority,
        dueDate: task.dueDate ?? '',
        assigneeId: task.assignee ? `${task.assignee.id}` : '',
      });
      setLoadedMembers(members ?? []);
    } else {
      const defaultProject = projectId ?? projects?.[0]?.id ?? '';
      setForm({ ...EMPTY_FORM, projectId: defaultProject ? `${defaultProject}` : '' });
      setLoadedMembers(members ?? []);
    }
    setError(null);
  }, [open, task, projectId, projects, members]);

  useEffect(() => {
    if (!open || !needsProjectPicker || !form.projectId) {
      return;
    }
    let cancelled = false;
    fetchMembers(Number(form.projectId))
      .then((list) => {
        if (!cancelled) {
          setLoadedMembers(list);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoadedMembers([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open, needsProjectPicker, form.projectId]);

  const effectiveMembers = members && !needsProjectPicker ? members : loadedMembers;

  const update = (field: keyof FormState, value: string) => {
    setForm((previous) => {
      if (field === 'projectId') {
        return { ...previous, projectId: value, assigneeId: '' };
      }
      return { ...previous, [field]: value };
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const targetProjectId = projectId ?? (form.projectId ? Number(form.projectId) : NaN);
    if (!editing && !Number.isFinite(targetProjectId)) {
      setError('Veuillez sélectionner un projet.');
      return;
    }
    if (!form.title.trim() || !form.description.trim()) {
      setError('Le titre et la description sont obligatoires.');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      let saved: Task;
      if (task) {
        saved = await updateTask(task.id, {
          title: form.title.trim(),
          description: form.description.trim(),
          dueDate: form.dueDate || null,
          assigneeId: form.assigneeId ? Number(form.assigneeId) : null,
        });
      } else {
        const payload: TaskPayload = {
          projectId: targetProjectId,
          title: form.title.trim(),
          description: form.description.trim(),
          priority: form.priority,
          dueDate: form.dueDate || null,
          assigneeId: form.assigneeId ? Number(form.assigneeId) : null,
        };
        saved = await createTask(payload);
        if (initialStatus && initialStatus !== 'TODO') {
          saved = await changeTaskStatus(saved.id, initialStatus);
        }
      }
      feedback.success(editing ? 'Tâche mise à jour.' : 'Tâche créée avec succès.');
      onSaved(saved);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>
        {editing
          ? 'Modifier la tâche'
          : initialStatus
            ? `Nouvelle tâche · ${STATUS_LABELS[initialStatus]}`
            : 'Nouvelle tâche'}
      </DialogTitle>
      <DialogContent>
        <Stack component="form" id="task-form" spacing={2} onSubmit={handleSubmit} sx={{ pt: 1 }}>
          {error && <Alert severity="error">{error}</Alert>}
          {needsProjectPicker && projects && (
            <TextField
              select
              label="Projet"
              value={form.projectId}
              onChange={(event) => update('projectId', event.target.value)}
              required
              fullWidth
            >
              {projects.map((p) => (
                <MenuItem key={p.id} value={`${p.id}`}>
                  {p.name}
                </MenuItem>
              ))}
            </TextField>
          )}
          <TextField
            label="Titre"
            value={form.title}
            onChange={(event) => update('title', event.target.value)}
            required
            fullWidth
            autoFocus={!needsProjectPicker}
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
            {!editing && (
              <TextField
                select
                label="Priorité"
                value={form.priority}
                onChange={(event) => update('priority', event.target.value)}
                fullWidth
              >
                {PRIORITY_ORDER.slice()
                  .reverse()
                  .map((priority) => (
                    <MenuItem key={priority} value={priority}>
                      {PRIORITY_LABELS[priority]}
                    </MenuItem>
                  ))}
              </TextField>
            )}
            <TextField
              label="Date limite"
              type="date"
              value={form.dueDate}
              onChange={(event) => update('dueDate', event.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
              fullWidth
            />
          </Stack>
          <TextField
            select
            label="Responsable"
            value={form.assigneeId}
            onChange={(event) => update('assigneeId', event.target.value)}
            helperText="Seuls les membres du projet peuvent être assignés."
            fullWidth
          >
            <MenuItem value="">Non assignée</MenuItem>
            {effectiveMembers.map((member) => (
              <MenuItem key={member.id} value={`${member.id}`}>
                {fullName(member)}
              </MenuItem>
            ))}
          </TextField>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={busy} color="inherit">
          Annuler
        </Button>
        <Button type="submit" form="task-form" variant="contained" disabled={busy}>
          {busy ? 'Enregistrement…' : editing ? 'Enregistrer' : 'Créer la tâche'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
