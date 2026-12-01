import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import GroupOutlinedIcon from '@mui/icons-material/GroupOutlined';
import ViewKanbanIcon from '@mui/icons-material/ViewKanban';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import LinearProgress from '@mui/material/LinearProgress';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Tab from '@mui/material/Tab';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Tabs from '@mui/material/Tabs';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { addMember, deleteProject, fetchMembers, getProject, removeMember } from '../api/projects';
import { listTasks } from '../api/tasks';
import { fetchDirectory } from '../api/users';
import { errorMessage } from '../api/client';
import type { Member, Project, Task, UserSummary } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { PriorityChip, ProjectStatusChip, StatusChip } from '../components/Chips';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { EntityAvatar } from '../components/EntityAvatar';
import { useFeedback } from '../components/FeedbackProvider';
import { SectionLoader } from '../components/Loaders';
import { PageHeader } from '../components/PageHeader';
import { ProjectFormDialog } from '../components/ProjectFormDialog';
import { TaskFormDialog } from '../components/TaskFormDialog';
import { ROLE_COLORS, ROLE_LABELS, STATUS_LABELS, STATUS_ORDER, STATUS_STYLES } from '../labels';
import { formatDate, fullName, isDateOverdue } from '../utils';

export function ProjectDetailPage() {
  const { projectId: projectIdParam } = useParams();
  const projectId = Number(projectIdParam);
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const feedback = useFeedback();

  const [project, setProject] = useState<Project | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [directory, setDirectory] = useState<UserSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<'overview' | 'members'>(
    location.pathname.endsWith('/members') ? 'members' : 'overview',
  );
  const [editOpen, setEditOpen] = useState(false);
  const [taskOpen, setTaskOpen] = useState(false);
  const [memberDialogOpen, setMemberDialogOpen] = useState(false);
  const [selectedMember, setSelectedMember] = useState('');
  const [addingMember, setAddingMember] = useState(false);
  const [memberDialogError, setMemberDialogError] = useState<string | null>(null);
  const [removeTarget, setRemoveTarget] = useState<Member | null>(null);
  const [removing, setRemoving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setTab(location.pathname.endsWith('/members') ? 'members' : 'overview');
  }, [location.pathname]);

  const load = useCallback(async () => {
    if (!Number.isFinite(projectId)) {
      setError('Identifiant de projet invalide.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [projectData, memberData, taskPage] = await Promise.all([
        getProject(projectId),
        fetchMembers(projectId),
        listTasks({ projectId, size: 100, sort: 'updatedAt,desc' }),
      ]);
      setProject(projectData);
      setMembers(memberData);
      setTasks(taskPage.content);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void load();
  }, [load]);

  const loadDirectory = useCallback(async () => {
    try {
      setDirectory(await fetchDirectory());
    } catch {
      setDirectory([]);
    }
  }, []);

  useEffect(() => {
    if (user && (user.role === 'ADMIN' || user.role === 'PROJECT_MANAGER')) {
      void loadDirectory();
    }
  }, [user, loadDirectory]);

  const canManage = Boolean(
    user && project && (user.role === 'ADMIN' || project.manager.id === user.id),
  );

  const handleTabChange = (_event: unknown, value: 'overview' | 'members') => {
    setTab(value);
    navigate(value === 'members' ? `/projects/${projectId}/members` : `/projects/${projectId}`, {
      replace: true,
    });
  };

  const openMemberDialog = () => {
    setSelectedMember('');
    setMemberDialogError(null);
    setMemberDialogOpen(true);
    if (directory.length === 0) {
      void loadDirectory();
    }
  };

  const submitMember = async () => {
    if (!selectedMember) {
      setMemberDialogError('Sélectionnez un utilisateur.');
      return;
    }
    setAddingMember(true);
    setMemberDialogError(null);
    try {
      await addMember(projectId, Number(selectedMember));
      feedback.success('Membre ajouté au projet.');
      setMemberDialogOpen(false);
      await load();
    } catch (err) {
      setMemberDialogError(errorMessage(err));
    } finally {
      setAddingMember(false);
    }
  };

  const confirmRemoveMember = async () => {
    if (!removeTarget) {
      return;
    }
    setRemoving(true);
    try {
      await removeMember(projectId, removeTarget.id);
      feedback.success('Membre retiré du projet.');
      setRemoveTarget(null);
      await load();
    } catch (err) {
      feedback.error(errorMessage(err));
    } finally {
      setRemoving(false);
    }
  };

  const confirmDeleteProject = async () => {
    if (!project) {
      return;
    }
    setDeleting(true);
    try {
      await deleteProject(project.id);
      feedback.success('Projet supprimé.');
      navigate('/projects', { replace: true });
    } catch (err) {
      feedback.error(errorMessage(err));
      setDeleting(false);
    }
  };

  if (loading && !project) {
    return <SectionLoader label="Chargement du projet…" />;
  }

  if (error || !project) {
    return (
      <>
        <PageHeader title="Projet" backTo="/projects" />
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => void load()}>
              Réessayer
            </Button>
          }
        >
          {error ?? 'Projet introuvable.'}
        </Alert>
      </>
    );
  }

  const remainingTasks = Math.max(project.taskCount - project.doneTaskCount, 0);
  const overdueMembers = members.reduce((total, member) => total + member.overdueTaskCount, 0);
  const addableMembers = directory.filter((candidate) => !members.some((member) => member.id === candidate.id));
  const maxLoad = Math.max(...members.map((member) => member.taskCount), 1);

  return (
    <>
      <PageHeader
        title={project.name}
        subtitle={`Chef de projet : ${fullName(project.manager)}`}
        backTo="/projects"
        actions={
          <>
            <Button variant="contained" startIcon={<ViewKanbanIcon />} onClick={() => navigate(`/projects/${project.id}/board`)}>
              Kanban
            </Button>
            {canManage && (
              <>
                <Button variant="outlined" startIcon={<AddIcon />} onClick={() => setTaskOpen(true)}>
                  Tâche
                </Button>
                <Button variant="outlined" startIcon={<EditOutlinedIcon />} onClick={() => setEditOpen(true)}>
                  Modifier
                </Button>
                <Tooltip title="Supprimer le projet">
                  <IconButton color="error" onClick={() => setDeleteOpen(true)} aria-label="Supprimer le projet">
                    <DeleteOutlinedIcon />
                  </IconButton>
                </Tooltip>
              </>
            )}
          </>
        }
      />

      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', mb: 2.5 }}>
        <ProjectStatusChip status={project.status} />
        <Chip size="small" label={`${project.memberCount} membre(s)`} variant="outlined" />
        <Chip size="small" label={`${project.taskCount} tâche(s)`} variant="outlined" />
        {project.status === 'OVERDUE' && (
          <Chip size="small" color="error" label={`Échéance dépassée : ${formatDate(project.dueDate)}`} />
        )}
      </Box>

      <Tabs value={tab} onChange={handleTabChange} sx={{ mb: 2.5 }}>
        <Tab value="overview" label="Vue d'ensemble" />
        <Tab value="members" label={`Équipe (${members.length})`} />
      </Tabs>

      {tab === 'overview' ? (
        <Box
          sx={{
            display: 'grid',
            gap: 2.5,
            gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 2fr) minmax(300px, 1fr)' },
          }}
        >
          <Stack spacing={2.5}>
            <Paper sx={{ p: 3, border: '1px solid', borderColor: 'divider' }}>
              <Typography variant="h3" sx={{ mb: 1 }}>
                Description
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.7 }}>
                {project.description}
              </Typography>
            </Paper>

            <Box
              sx={{
                display: 'grid',
                gap: 2,
                gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(4, 1fr)' },
              }}
            >
              {[
                { label: 'Tâches', value: project.taskCount },
                { label: 'Terminées', value: project.doneTaskCount },
                { label: 'Restantes', value: remainingTasks },
                { label: 'En retard', value: overdueMembers },
              ].map((item) => (
                <Paper key={item.label} sx={{ p: 2, border: '1px solid', borderColor: 'divider' }}>
                  <Typography variant="caption" color="text.secondary">
                    {item.label}
                  </Typography>
                  <Typography variant="h3" sx={{ mt: 0.5 }}>
                    {item.value}
                  </Typography>
                </Paper>
              ))}
            </Box>

            <Paper sx={{ p: 3, border: '1px solid', borderColor: 'divider' }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                <Typography variant="h3">Avancement global</Typography>
                <Typography variant="h4" color="primary">
                  {project.progressPercent}%
                </Typography>
              </Box>
              <LinearProgress
                variant="determinate"
                value={project.progressPercent}
                sx={{ height: 10, borderRadius: 6, bgcolor: '#EEF2F7', '& .MuiLinearProgress-bar': { borderRadius: 6 } }}
              />
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                {project.doneTaskCount} tâche(s) terminée(s) sur {project.taskCount}
              </Typography>
            </Paper>

            <Paper sx={{ p: 3, border: '1px solid', borderColor: 'divider' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
                <Typography variant="h3">Dernières tâches du projet</Typography>
                <Button size="small" onClick={() => navigate(`/projects/${project.id}/board`)}>
                  Ouvrir le Kanban
                </Button>
              </Box>
              {tasks.length === 0 ? (
                <EmptyState title="Aucune tâche" description="Créez une première tâche pour démarrer le suivi." />
              ) : (
                <Stack divider={<Divider flexItem />}>
                  {tasks.slice(0, 5).map((task) => (
                    <Box
                      key={task.id}
                      onClick={() => navigate(`/tasks/${task.id}`)}
                      sx={{
                        py: 1.25,
                        px: 0.75,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 1.5,
                        cursor: 'pointer',
                        borderRadius: 1,
                        '&:hover': { bgcolor: '#F8FAFC' },
                      }}
                    >
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
                          #{task.id} · {task.title}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {fullName(task.assignee)} · {task.dueDate ? formatDate(task.dueDate) : 'Sans échéance'}
                        </Typography>
                      </Box>
                      <Stack direction="row" spacing={0.75} sx={{ flexShrink: 0 }}>
                        <PriorityChip priority={task.priority} />
                        <StatusChip status={task.status} />
                      </Stack>
                    </Box>
                  ))}
                </Stack>
              )}
            </Paper>

            <Paper sx={{ p: 3, border: '1px solid', borderColor: 'divider' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                <Typography variant="h3">Équipe</Typography>
                <Button size="small" startIcon={<GroupOutlinedIcon />} onClick={() => handleTabChange(null, 'members')}>
                  {canManage ? 'Gérer' : "Voir l'équipe"}
                </Button>
              </Box>
              <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                {members.map((member) => (
                  <Tooltip key={member.id} title={`${fullName(member)} · ${ROLE_LABELS[member.role]}`}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, pr: 1.5, py: 0.5, borderRadius: 5, bgcolor: '#F8FAFC' }}>
                      <EntityAvatar firstName={member.firstName} lastName={member.lastName} id={member.id} size={30} />
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {member.firstName} {member.lastName}
                      </Typography>
                      {member.id === project.manager.id && (
                        <Chip size="small" label="Chef" sx={{ height: 20, bgcolor: '#EEF2FF', color: '#4338CA' }} />
                      )}
                    </Box>
                  </Tooltip>
                ))}
              </Stack>
            </Paper>
          </Stack>

          <Stack spacing={2.5}>
            <Paper sx={{ p: 3, border: '1px solid', borderColor: 'divider' }}>
              <Typography variant="h3" sx={{ mb: 2 }}>
                Informations
              </Typography>
              <Stack spacing={2}>
                <Box>
                  <Typography variant="caption" color="text.secondary">
                    Chef de projet
                  </Typography>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5 }}>
                    <EntityAvatar
                      firstName={project.manager.firstName}
                      lastName={project.manager.lastName}
                      id={project.manager.id}
                      size={32}
                    />
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
                        {fullName(project.manager)}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" noWrap>
                        {project.manager.email}
                      </Typography>
                    </Box>
                  </Box>
                </Box>
                <Divider />
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="body2" color="text.secondary">
                    Date de début
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {formatDate(project.startDate)}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="body2" color="text.secondary">
                    Date limite
                  </Typography>
                  <Typography
                    variant="body2"
                    color={isDateOverdue(project.dueDate, project.status === 'COMPLETED') ? 'error.main' : 'text.primary'}
                    sx={{ fontWeight: 600 }}
                  >
                    {formatDate(project.dueDate)}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="body2" color="text.secondary">
                    Créé le
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {formatDate(project.createdAt)}
                  </Typography>
                </Box>
              </Stack>
            </Paper>

            <Paper sx={{ p: 3, border: '1px solid', borderColor: 'divider' }}>
              <Typography variant="h3" sx={{ mb: 1.5 }}>
                Répartition par statut
              </Typography>
              <Stack spacing={1.5}>
                {STATUS_ORDER.map((status) => {
                  const count = tasks.filter((t) => t.status === status).length;
                  const pct = tasks.length > 0 ? Math.round((count / tasks.length) * 100) : 0;
                  const style = STATUS_STYLES[status];
                  return (
                    <Box key={status}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.4 }}>
                        <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary' }}>
                          {STATUS_LABELS[status]}
                        </Typography>
                        <Typography variant="caption" sx={{ fontWeight: 700 }}>
                          {count} ({pct}%)
                        </Typography>
                      </Box>
                      <LinearProgress
                        variant="determinate"
                        value={pct}
                        sx={{
                          height: 6,
                          borderRadius: 3,
                          bgcolor: '#EEF2F7',
                          '& .MuiLinearProgress-bar': { bgcolor: style.accent, borderRadius: 3 },
                        }}
                      />
                    </Box>
                  );
                })}
              </Stack>
              <Button
                fullWidth
                variant="outlined"
                sx={{ mt: 2.5 }}
                startIcon={<ViewKanbanIcon />}
                onClick={() => navigate(`/projects/${project.id}/board`)}
              >
                Ouvrir le tableau Kanban
              </Button>
            </Paper>

            {canManage && (
              <Paper sx={{ p: 3, border: '1px solid', borderColor: 'divider' }}>
                <Typography variant="h3" sx={{ mb: 1.5 }}>
                  Actions rapides
                </Typography>
                <Stack spacing={1}>
                  <Button fullWidth variant="contained" startIcon={<AddIcon />} onClick={() => setTaskOpen(true)}>
                    Nouvelle tâche
                  </Button>
                  <Button fullWidth variant="outlined" startIcon={<EditOutlinedIcon />} onClick={() => setEditOpen(true)}>
                    Modifier le projet
                  </Button>
                </Stack>
              </Paper>
            )}
          </Stack>
        </Box>
      ) : (
        <Paper sx={{ border: '1px solid', borderColor: 'divider', overflow: 'hidden' }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 2.5, gap: 2 }}>
            <Box>
              <Typography variant="h3">Équipe du projet</Typography>
              <Typography variant="body2" color="text.secondary">
                Charge de travail par membre du projet.
              </Typography>
            </Box>
            {canManage && (
              <Button variant="contained" startIcon={<AddIcon />} onClick={openMemberDialog}>
                Ajouter un membre
              </Button>
            )}
          </Box>
          {members.length === 0 ? (
            <EmptyState title="Aucun membre" description="Ajoutez des membres pour collaborer sur ce projet." />
          ) : (
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Membre</TableCell>
                    <TableCell>Rôle</TableCell>
                    <TableCell>Charge de travail</TableCell>
                    <TableCell align="right">En retard</TableCell>
                    {canManage && <TableCell align="right">Actions</TableCell>}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {members.map((member) => (
                    <TableRow key={member.id} hover>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                          <EntityAvatar firstName={member.firstName} lastName={member.lastName} id={member.id} size={34} />
                          <Box sx={{ minWidth: 0 }}>
                            <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
                              {member.firstName} {member.lastName}
                            </Typography>
                            <Typography variant="caption" color="text.secondary" noWrap>
                              {member.email}
                            </Typography>
                          </Box>
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          label={ROLE_LABELS[member.role]}
                          sx={{ bgcolor: `${ROLE_COLORS[member.role]}14`, color: ROLE_COLORS[member.role] }}
                        />
                      </TableCell>
                      <TableCell sx={{ minWidth: 220 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                          <LinearProgress
                            variant="determinate"
                            value={(member.taskCount / maxLoad) * 100}
                            sx={{ flexGrow: 1, height: 7, borderRadius: 4, bgcolor: '#EEF2F7' }}
                          />
                          <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>
                            {member.taskCount} tâche(s) · {member.doneTaskCount} finie(s)
                          </Typography>
                        </Box>
                      </TableCell>
                      <TableCell align="right">
                        {member.overdueTaskCount > 0 ? (
                          <Chip size="small" color="error" label={member.overdueTaskCount} />
                        ) : (
                          <Typography variant="caption" color="text.secondary">
                            0
                          </Typography>
                        )}
                      </TableCell>
                      {canManage && (
                        <TableCell align="right">
                          {member.id !== project.manager.id ? (
                            <Tooltip title="Retirer du projet">
                              <IconButton size="small" color="error" onClick={() => setRemoveTarget(member)}>
                                <DeleteOutlinedIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          ) : (
                            <Typography variant="caption" color="text.secondary">
                              Chef
                            </Typography>
                          )}
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Paper>
      )}

      <ProjectFormDialog
        open={editOpen}
        project={project}
        directory={directory}
        onClose={() => setEditOpen(false)}
        onSaved={() => {
          setEditOpen(false);
          void load();
        }}
      />

      <TaskFormDialog
        open={taskOpen}
        projectId={project.id}
        members={members}
        onClose={() => setTaskOpen(false)}
        onSaved={() => {
          setTaskOpen(false);
          void load();
        }}
      />

      <Dialog open={memberDialogOpen} onClose={addingMember ? undefined : () => setMemberDialogOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Ajouter un membre</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {memberDialogError && <Alert severity="error">{memberDialogError}</Alert>}
            {addableMembers.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                Tous les utilisateurs actifs sont déjà membres de ce projet.
              </Typography>
            ) : (
              <TextField
                select
                label="Utilisateur"
                value={selectedMember}
                onChange={(event) => setSelectedMember(event.target.value)}
                fullWidth
              >
                {addableMembers.map((candidate) => (
                  <MenuItem key={candidate.id} value={`${candidate.id}`}>
                    {fullName(candidate)} — {ROLE_LABELS[candidate.role]}
                  </MenuItem>
                ))}
              </TextField>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setMemberDialogOpen(false)} disabled={addingMember} color="inherit">
            Annuler
          </Button>
          <Button
            variant="contained"
            onClick={() => void submitMember()}
            disabled={addingMember || addableMembers.length === 0}
          >
            {addingMember ? 'Ajout…' : 'Ajouter'}
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        title="Retirer ce membre ?"
        message={`${removeTarget ? fullName(removeTarget) : ''} sera retiré du projet. Ses tâches assignées seront désassignées.`}
        confirmLabel="Retirer"
        destructive
        loading={removing}
        onClose={() => setRemoveTarget(null)}
        onConfirm={() => void confirmRemoveMember()}
      />

      <ConfirmDialog
        open={deleteOpen}
        title="Supprimer ce projet ?"
        message={`Le projet « ${project.name} », ses tâches et ses commentaires seront définitivement supprimés.`}
        confirmLabel="Supprimer"
        destructive
        loading={deleting}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => void confirmDeleteProject()}
      />
    </>
  );
}
