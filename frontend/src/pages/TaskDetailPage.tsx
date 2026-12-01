import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import SendIcon from '@mui/icons-material/Send';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import Link from '@mui/material/Link';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import {
  addComment,
  changeTaskPriority,
  changeTaskStatus,
  deleteComment,
  deleteTask,
  fetchComments,
  getTask,
  updateComment,
} from '../api/tasks';
import { fetchMembers, getProject } from '../api/projects';
import { errorMessage } from '../api/client';
import type { Comment, Member, Project, Task, TaskPriority, TaskStatus } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { PriorityChip, StatusChip } from '../components/Chips';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { EntityAvatar } from '../components/EntityAvatar';
import { useFeedback } from '../components/FeedbackProvider';
import { SectionLoader } from '../components/Loaders';
import { PageHeader } from '../components/PageHeader';
import { TaskFormDialog } from '../components/TaskFormDialog';
import { PRIORITY_LABELS, PRIORITY_ORDER, ROLE_LABELS, STATUS_LABELS, STATUS_ORDER } from '../labels';
import { formatDate, formatDateTime, fullName, isTaskOverdue, relativeDate } from '../utils';

export function TaskDetailPage() {
  const { taskId: taskIdParam } = useParams();
  const taskId = Number(taskIdParam);
  const navigate = useNavigate();
  const { user } = useAuth();
  const feedback = useFeedback();

  const [task, setTask] = useState<Task | null>(null);
  const [project, setProject] = useState<Project | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [statusBusy, setStatusBusy] = useState(false);
  const [priorityBusy, setPriorityBusy] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [newComment, setNewComment] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState<number | null>(null);
  const [editingContent, setEditingContent] = useState('');
  const [savingComment, setSavingComment] = useState(false);
  const [commentDeleteTarget, setCommentDeleteTarget] = useState<Comment | null>(null);
  const [deletingComment, setDeletingComment] = useState(false);

  const load = useCallback(async () => {
    if (!Number.isFinite(taskId)) {
      setError('Identifiant de tâche invalide.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const taskData = await getTask(taskId);
      const [projectData, memberData, commentData] = await Promise.all([
        getProject(taskData.projectId),
        fetchMembers(taskData.projectId),
        fetchComments(taskData.id),
      ]);
      setTask(taskData);
      setProject(projectData);
      setMembers(memberData);
      setComments(commentData);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  useEffect(() => {
    void load();
  }, [load]);

  const canManage = Boolean(user && project && (user.role === 'ADMIN' || project.manager.id === user.id));
  const canProcess = Boolean(canManage || (user && task?.assignee?.id === user.id));
  const canModifyComment = (comment: Comment) =>
    Boolean(user && (user.role === 'ADMIN' || comment.author.id === user.id));

  const handleStatus = async (status: TaskStatus) => {
    if (!task) {
      return;
    }
    setStatusBusy(true);
    try {
      const updated = await changeTaskStatus(task.id, status);
      setTask(updated);
      feedback.success(`Statut mis à jour : ${STATUS_LABELS[status]}.`);
    } catch (err) {
      feedback.error(errorMessage(err));
    } finally {
      setStatusBusy(false);
    }
  };

  const handlePriority = async (priority: TaskPriority) => {
    if (!task) {
      return;
    }
    setPriorityBusy(true);
    try {
      const updated = await changeTaskPriority(task.id, priority);
      setTask(updated);
      feedback.success(`Priorité mise à jour : ${PRIORITY_LABELS[priority]}.`);
    } catch (err) {
      feedback.error(errorMessage(err));
    } finally {
      setPriorityBusy(false);
    }
  };

  const submitComment = async () => {
    if (!task || !newComment.trim()) {
      return;
    }
    setSubmittingComment(true);
    try {
      const created = await addComment(task.id, newComment.trim());
      setComments((current) => [...current, created]);
      setNewComment('');
      feedback.success('Commentaire ajouté.');
    } catch (err) {
      feedback.error(errorMessage(err));
    } finally {
      setSubmittingComment(false);
    }
  };

  const saveComment = async () => {
    if (editingCommentId === null || !editingContent.trim()) {
      return;
    }
    setSavingComment(true);
    try {
      const updated = await updateComment(editingCommentId, editingContent.trim());
      setComments((current) => current.map((comment) => (comment.id === updated.id ? updated : comment)));
      setEditingCommentId(null);
      setEditingContent('');
      feedback.success('Commentaire modifié.');
    } catch (err) {
      feedback.error(errorMessage(err));
    } finally {
      setSavingComment(false);
    }
  };

  const confirmDeleteComment = async () => {
    if (!commentDeleteTarget) {
      return;
    }
    setDeletingComment(true);
    try {
      await deleteComment(commentDeleteTarget.id);
      setComments((current) => current.filter((comment) => comment.id !== commentDeleteTarget.id));
      setCommentDeleteTarget(null);
      feedback.success('Commentaire supprimé.');
    } catch (err) {
      feedback.error(errorMessage(err));
    } finally {
      setDeletingComment(false);
    }
  };

  const confirmDeleteTask = async () => {
    if (!task) {
      return;
    }
    setDeleting(true);
    try {
      await deleteTask(task.id);
      feedback.success('Tâche supprimée.');
      navigate(`/projects/${task.projectId}/board`, { replace: true });
    } catch (err) {
      feedback.error(errorMessage(err));
      setDeleting(false);
    }
  };

  if (loading && !task) {
    return <SectionLoader label="Chargement de la tâche…" />;
  }

  if (error || !task) {
    return (
      <>
        <PageHeader title="Tâche" backTo="/tasks" />
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => void load()}>
              Réessayer
            </Button>
          }
        >
          {error ?? 'Tâche introuvable.'}
        </Alert>
      </>
    );
  }

  const overdue = isTaskOverdue(task);

  return (
    <>
      <PageHeader
        title={task.title}
        subtitle={`Projet : ${task.projectName}`}
        backTo="/tasks"
        actions={
          canManage ? (
            <>
              <Button variant="outlined" startIcon={<EditOutlinedIcon />} onClick={() => setEditOpen(true)}>
                Modifier
              </Button>
              <Tooltip title="Supprimer la tâche">
                <IconButton color="error" onClick={() => setDeleteOpen(true)} aria-label="Supprimer la tâche">
                  <DeleteOutlinedIcon />
                </IconButton>
              </Tooltip>
            </>
          ) : undefined
        }
      />

      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', mb: 2.5 }}>
        <StatusChip status={task.status} />
        <PriorityChip priority={task.priority} />
        <Chip
          size="small"
          variant="outlined"
          label={task.projectName}
          onClick={() => navigate(`/projects/${task.projectId}`)}
        />
        {overdue && <Chip size="small" color="error" label={`En retard depuis le ${formatDate(task.dueDate)}`} />}
      </Box>

      <Box
        sx={{
          display: 'grid',
          gap: 2.5,
          gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 2fr) minmax(300px, 1fr)' },
        }}
      >
        <Stack spacing={2.5}>
          <Paper sx={{ p: 3, border: '1px solid', borderColor: 'divider' }}>
            <Typography variant="h3" sx={{ mb: 1.5 }}>
              Description
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.75 }}>
              {task.description}
            </Typography>
          </Paper>

          <Paper sx={{ p: 3, border: '1px solid', borderColor: 'divider' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
              <Typography variant="h3">Commentaires ({comments.length})</Typography>
            </Box>

            {comments.length === 0 ? (
              <EmptyState
                title="Aucun commentaire"
                description="Soyez le premier à commenter cette tâche pour partager une information avec l'équipe."
              />
            ) : (
              <Stack spacing={2} divider={<Divider flexItem />}>
                {comments.map((comment) => (
                  <Box key={comment.id} sx={{ display: 'flex', gap: 1.5 }}>
                    <EntityAvatar
                      firstName={comment.author.firstName}
                      lastName={comment.author.lastName}
                      id={comment.author.id}
                      size={36}
                    />
                    <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                      <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, flexWrap: 'wrap' }}>
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>
                          {fullName(comment.author)}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {ROLE_LABELS[comment.author.role]} · {relativeDate(comment.createdAt)}
                        </Typography>
                        {canModifyComment(comment) && editingCommentId !== comment.id && (
                          <Box sx={{ ml: 'auto', display: 'flex', gap: 0.5 }}>
                            <IconButton
                              size="small"
                              aria-label="Modifier le commentaire"
                              onClick={() => {
                                setEditingCommentId(comment.id);
                                setEditingContent(comment.content);
                              }}
                            >
                              <EditOutlinedIcon fontSize="small" />
                            </IconButton>
                            <IconButton
                              size="small"
                              color="error"
                              aria-label="Supprimer le commentaire"
                              onClick={() => setCommentDeleteTarget(comment)}
                            >
                              <DeleteOutlinedIcon fontSize="small" />
                            </IconButton>
                          </Box>
                        )}
                      </Box>
                      {editingCommentId === comment.id ? (
                        <Box sx={{ mt: 1 }}>
                          <TextField
                            value={editingContent}
                            onChange={(event) => setEditingContent(event.target.value)}
                            multiline
                            minRows={2}
                            fullWidth
                            autoFocus
                          />
                          <Stack direction="row" spacing={1} sx={{ mt: 1, justifyContent: 'flex-end' }}>
                            <Button
                              size="small"
                              color="inherit"
                              onClick={() => {
                                setEditingCommentId(null);
                                setEditingContent('');
                              }}
                              disabled={savingComment}
                            >
                              Annuler
                            </Button>
                            <Button
                              size="small"
                              variant="contained"
                              onClick={() => void saveComment()}
                              disabled={savingComment || !editingContent.trim()}
                            >
                              {savingComment ? 'Enregistrement…' : 'Enregistrer'}
                            </Button>
                          </Stack>
                        </Box>
                      ) : (
                        <Typography variant="body2" sx={{ mt: 0.5, whiteSpace: 'pre-wrap', lineHeight: 1.65 }}>
                          {comment.content}
                        </Typography>
                      )}
                    </Box>
                  </Box>
                ))}
              </Stack>
            )}

            <Divider sx={{ my: 2.5 }} />
            <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start' }}>
              {user && (
                <EntityAvatar firstName={user.firstName} lastName={user.lastName} id={user.id} size={36} />
              )}
              <Box sx={{ flexGrow: 1 }}>
                <TextField
                  placeholder="Écrire un commentaire…"
                  value={newComment}
                  onChange={(event) => setNewComment(event.target.value)}
                  multiline
                  minRows={2}
                  fullWidth
                />
                <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 1 }}>
                  <Button
                    variant="contained"
                    startIcon={<SendIcon />}
                    onClick={() => void submitComment()}
                    disabled={submittingComment || !newComment.trim()}
                  >
                    {submittingComment ? 'Envoi…' : 'Commenter'}
                  </Button>
                </Box>
              </Box>
            </Box>
          </Paper>
        </Stack>

        <Stack spacing={2.5}>
          <Paper sx={{ p: 3, border: '1px solid', borderColor: 'divider' }}>
            <Typography variant="h3" sx={{ mb: 2 }}>
              Suivi
            </Typography>
            <Stack spacing={2}>
              <TextField
                select
                label="Statut"
                value={task.status}
                onChange={(event) => void handleStatus(event.target.value as TaskStatus)}
                disabled={!canProcess || statusBusy}
                helperText={canProcess ? undefined : 'Seuls le chef de projet et le responsable peuvent modifier.'}
                fullWidth
              >
                {STATUS_ORDER.map((status) => (
                  <MenuItem key={status} value={status}>
                    {STATUS_LABELS[status]}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                select
                label="Priorité"
                value={task.priority}
                onChange={(event) => void handlePriority(event.target.value as TaskPriority)}
                disabled={!canProcess || priorityBusy}
                fullWidth
              >
                {PRIORITY_ORDER.map((priority) => (
                  <MenuItem key={priority} value={priority}>
                    {PRIORITY_LABELS[priority]}
                  </MenuItem>
                ))}
              </TextField>
              <Divider />
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Responsable
                </Typography>
                {task.assignee ? (
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5 }}>
                    <EntityAvatar
                      firstName={task.assignee.firstName}
                      lastName={task.assignee.lastName}
                      id={task.assignee.id}
                      size={32}
                    />
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
                        {fullName(task.assignee)}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" noWrap>
                        {task.assignee.email}
                      </Typography>
                    </Box>
                  </Box>
                ) : (
                  <Typography variant="body2" sx={{ mt: 0.5 }}>
                    Non assignée
                  </Typography>
                )}
              </Box>
              <Divider />
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography variant="body2" color="text.secondary">
                  Échéance
                </Typography>
                <Typography variant="body2" color={overdue ? 'error.main' : 'text.primary'} sx={{ fontWeight: 600 }}>
                  {formatDate(task.dueDate)}
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography variant="body2" color="text.secondary">
                  Créée le
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {formatDate(task.createdAt)}
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography variant="body2" color="text.secondary">
                  Mise à jour
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {formatDateTime(task.updatedAt)}
                </Typography>
              </Box>
            </Stack>
          </Paper>

          <Paper sx={{ p: 3, border: '1px solid', borderColor: 'divider' }}>
            <Typography variant="h3" sx={{ mb: 1.5 }}>
              Navigation
            </Typography>
            <Stack spacing={1}>
              <Button fullWidth variant="outlined" onClick={() => navigate(`/projects/${task.projectId}/board`)}>
                Tableau Kanban du projet
              </Button>
              <Button fullWidth variant="text" onClick={() => navigate(`/projects/${task.projectId}`)}>
                Détail du projet
              </Button>
              <Button fullWidth variant="text" onClick={() => navigate('/tasks')}>
                Toutes les tâches
              </Button>
            </Stack>
            <Divider sx={{ my: 2 }} />
            <Typography variant="caption" color="text.secondary">
              Projet :{' '}
              <Link component="button" type="button" onClick={() => navigate(`/projects/${task.projectId}`)}>
                {task.projectName}
              </Link>
            </Typography>
          </Paper>
        </Stack>
      </Box>

      <TaskFormDialog
        open={editOpen}
        projectId={task.projectId}
        members={members}
        task={task}
        onClose={() => setEditOpen(false)}
        onSaved={(updated) => {
          setTask(updated);
          setEditOpen(false);
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        title="Supprimer cette tâche ?"
        message="La tâche et ses commentaires seront définitivement supprimés."
        confirmLabel="Supprimer"
        destructive
        loading={deleting}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => void confirmDeleteTask()}
      />

      <ConfirmDialog
        open={Boolean(commentDeleteTarget)}
        title="Supprimer ce commentaire ?"
        message="Cette action est définitive."
        confirmLabel="Supprimer"
        destructive
        loading={deletingComment}
        onClose={() => setCommentDeleteTarget(null)}
        onConfirm={() => void confirmDeleteComment()}
      />
    </>
  );
}
