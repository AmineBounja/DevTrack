import { useCallback, useEffect, useState } from 'react';
import type { DragEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import AddIcon from '@mui/icons-material/Add';
import FolderOutlinedIcon from '@mui/icons-material/FolderOutlined';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import RefreshIcon from '@mui/icons-material/Refresh';
import SearchIcon from '@mui/icons-material/Search';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Chip from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import LinearProgress from '@mui/material/LinearProgress';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { changeTaskStatus, listTasks } from '../api/tasks';
import { fetchMembers, getProject, listProjects } from '../api/projects';
import { errorMessage } from '../api/client';
import type { Member, Project, Task, TaskPriority, TaskStatus } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { PriorityChip, ProjectStatusChip } from '../components/Chips';
import { EmptyState } from '../components/EmptyState';
import { EntityAvatar } from '../components/EntityAvatar';
import { useFeedback } from '../components/FeedbackProvider';
import { SectionLoader } from '../components/Loaders';
import { PageHeader } from '../components/PageHeader';
import { TaskFormDialog } from '../components/TaskFormDialog';
import {
  PRIORITY_LABELS,
  PRIORITY_ORDER,
  PRIORITY_STYLES,
  STATUS_LABELS,
  STATUS_ORDER,
  STATUS_STYLES,
} from '../labels';
import { formatDate, fullName, isTaskOverdue } from '../utils';

interface KanbanCardProps {
  task: Task;
  movable: boolean;
  dragging: boolean;
  onOpen: () => void;
  onDragStart: (event: DragEvent<HTMLDivElement>) => void;
  onDragEnd: () => void;
  onMove: (status: TaskStatus) => void;
}

function KanbanCard({ task, movable, dragging, onOpen, onDragStart, onDragEnd, onMove }: KanbanCardProps) {
  const [anchor, setAnchor] = useState<null | HTMLElement>(null);
  const overdue = isTaskOverdue(task);
  const priorityAccent = PRIORITY_STYLES[task.priority].color;

  return (
    <Card
      draggable={movable}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onClick={onOpen}
      sx={{
        p: 1.75,
        borderLeft: `3.5px solid ${priorityAccent}`,
        cursor: movable ? 'grab' : 'pointer',
        opacity: dragging ? 0.4 : 1,
        transition: 'box-shadow .15s ease, transform .15s ease',
        '&:hover': { boxShadow: '0 10px 24px rgba(15,23,42,0.08)', transform: 'translateY(-1px)' },
        '&:active': { cursor: movable ? 'grabbing' : 'pointer' },
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
          <Typography variant="caption" sx={{ fontFamily: 'monospace', fontWeight: 700, color: 'text.secondary' }}>
            #{task.id}
          </Typography>
          <PriorityChip priority={task.priority} />
        </Box>
        <IconButton
          size="small"
          onClick={(event) => {
            event.stopPropagation();
            setAnchor(event.currentTarget);
          }}
          aria-label="Actions de la tâche"
        >
          <MoreVertIcon fontSize="small" />
        </IconButton>
        <Menu
          anchorEl={anchor}
          open={Boolean(anchor)}
          onClose={() => setAnchor(null)}
          onClick={(event) => event.stopPropagation()}
        >
          <MenuItem
            onClick={() => {
              setAnchor(null);
              onOpen();
            }}
          >
            Ouvrir la tâche
          </MenuItem>
          {movable && <MenuItem disabled sx={{ fontSize: 12, opacity: '0.9 !important' }}>Déplacer vers…</MenuItem>}
          {movable &&
            STATUS_ORDER.filter((status) => status !== task.status).map((status) => (
              <MenuItem
                key={status}
                onClick={() => {
                  setAnchor(null);
                  onMove(status);
                }}
              >
                {STATUS_LABELS[status]}
              </MenuItem>
            ))}
        </Menu>
      </Box>

      <Typography variant="body2" sx={{ mt: 1.15, lineHeight: 1.45, fontWeight: 700 }}>
        {task.title}
      </Typography>

      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mt: 1.5, gap: 1 }}>
        {task.assignee ? (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, minWidth: 0 }}>
            <EntityAvatar
              firstName={task.assignee.firstName}
              lastName={task.assignee.lastName}
              id={task.assignee.id}
              size={24}
            />
            <Typography variant="caption" color="text.secondary" noWrap>
              {fullName(task.assignee)}
            </Typography>
          </Box>
        ) : (
          <Typography variant="caption" color="text.secondary">
            Non assignée
          </Typography>
        )}
        <Typography
          variant="caption"
          color={overdue ? 'error.main' : 'text.secondary'}
          sx={{ fontWeight: overdue ? 700 : 500, whiteSpace: 'nowrap' }}
        >
          {overdue ? `Retard · ${formatDate(task.dueDate)}` : task.dueDate ? formatDate(task.dueDate) : 'Sans échéance'}
        </Typography>
      </Box>
    </Card>
  );
}

interface KanbanColumnProps {
  status: TaskStatus;
  tasks: Task[];
  draggingId: number | null;
  isOver: boolean;
  canCreate: boolean;
  isMovable: (task: Task) => boolean;
  onCreateInColumn: () => void;
  onDragStart: (taskId: number) => void;
  onDragEnd: () => void;
  onDragEnter: () => void;
  onDrop: () => void;
  onOpen: (task: Task) => void;
  onMove: (task: Task, status: TaskStatus) => void;
}

function KanbanColumn({
  status,
  tasks,
  draggingId,
  isOver,
  canCreate,
  isMovable,
  onCreateInColumn,
  onDragStart,
  onDragEnd,
  onDragEnter,
  onDrop,
  onOpen,
  onMove,
}: KanbanColumnProps) {
  const style = STATUS_STYLES[status];

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    onDrop();
  };

  return (
    <Paper
      onDragOver={(event) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        onDragEnter();
      }}
      onDrop={handleDrop}
      sx={{
        p: 1.5,
        bgcolor: isOver ? '#EEF2FF' : '#F8FAFC',
        border: '1px solid',
        borderColor: isOver ? 'primary.main' : 'divider',
        display: 'flex',
        flexDirection: 'column',
        minHeight: 440,
        transition: 'background-color .12s ease, border-color .12s ease',
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 0.5, py: 0.5 }}>
        <Box sx={{ width: 9, height: 9, borderRadius: '50%', bgcolor: style.accent }} />
        <Typography variant="h6">{STATUS_LABELS[status]}</Typography>
        <Chip
          size="small"
          label={tasks.length}
          sx={{ height: 22, bgcolor: style.bg, color: style.color }}
        />
        {canCreate && (
          <Tooltip title={`Ajouter dans « ${STATUS_LABELS[status]} »`}>
            <IconButton size="small" onClick={onCreateInColumn} sx={{ ml: 'auto' }}>
              <AddIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
      </Box>
      <Stack spacing={1.25} sx={{ mt: 1.5, flexGrow: 1 }}>
        {tasks.map((task) => (
          <KanbanCard
            key={task.id}
            task={task}
            movable={isMovable(task)}
            dragging={draggingId === task.id}
            onOpen={() => onOpen(task)}
            onDragStart={(event) => {
              event.dataTransfer.effectAllowed = 'move';
              event.dataTransfer.setData('text/plain', `${task.id}`);
              onDragStart(task.id);
            }}
            onDragEnd={onDragEnd}
            onMove={(next) => onMove(task, next)}
          />
        ))}
        {tasks.length === 0 && (
          <Box
            sx={{
              border: '1px dashed',
              borderColor: isOver ? 'primary.main' : 'divider',
              borderRadius: 2,
              py: 4,
              textAlign: 'center',
            }}
          >
            <Typography variant="caption" color="text.secondary">
              Déposez une tâche ici
            </Typography>
          </Box>
        )}
      </Stack>
    </Paper>
  );
}

export function KanbanPage() {
  const { projectId: projectIdParam } = useParams();
  const routeProjectId = projectIdParam ? Number(projectIdParam) : null;
  const navigate = useNavigate();
  const { user } = useAuth();
  const feedback = useFeedback();

  const [availableProjects, setAvailableProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(routeProjectId);
  const [project, setProject] = useState<Project | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState<TaskStatus | null>(null);
  const [draggingId, setDraggingId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | TaskPriority>('ALL');
  const [assigneeFilter, setAssigneeFilter] = useState('ALL');
  const [mineOnly, setMineOnly] = useState(false);
  const [taskDialog, setTaskDialog] = useState<{ open: boolean; status?: TaskStatus }>({ open: false });

  useEffect(() => {
    setSelectedProjectId(routeProjectId);
  }, [routeProjectId]);

  useEffect(() => {
    let cancelled = false;
    listProjects({ size: 50 })
      .then((res) => {
        if (cancelled) return;
        setAvailableProjects(res.content);
        if (!routeProjectId && res.content.length > 0) {
          setSelectedProjectId((prev) => prev ?? res.content[0].id);
        } else if (!routeProjectId && res.content.length === 0) {
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled && !routeProjectId) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [routeProjectId]);

  const load = useCallback(async () => {
    if (selectedProjectId === null) {
      return;
    }
    if (!Number.isFinite(selectedProjectId)) {
      setError('Identifiant de projet invalide.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [projectData, memberData, taskPage] = await Promise.all([
        getProject(selectedProjectId),
        fetchMembers(selectedProjectId),
        listTasks({ projectId: selectedProjectId, size: 100, sort: 'createdAt,desc' }),
      ]);
      setProject(projectData);
      setMembers(memberData);
      setTasks(taskPage.content);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [selectedProjectId]);

  useEffect(() => {
    void load();
  }, [load]);

  const canManage = Boolean(user && project && (user.role === 'ADMIN' || project.manager.id === user.id));

  const isMovable = (task: Task) =>
    Boolean(canManage || (user && task.assignee?.id === user.id));

  const moveTask = async (task: Task, status: TaskStatus) => {
    if (task.status === status) {
      return;
    }
    const previous = tasks;
    setTasks((current) => current.map((item) => (item.id === task.id ? { ...item, status } : item)));
    try {
      const updated = await changeTaskStatus(task.id, status);
      setTasks((current) => current.map((item) => (item.id === task.id ? updated : item)));
      feedback.success(`« ${updated.title} » → ${STATUS_LABELS[status]}.`);
    } catch (err) {
      setTasks(previous);
      feedback.error(errorMessage(err));
    } finally {
      setDraggingId(null);
      setDragOver(null);
    }
  };

  if (loading && !project && selectedProjectId !== null) {
    return <SectionLoader label="Chargement du tableau Kanban…" />;
  }

  if (!routeProjectId && availableProjects.length === 0 && !loading) {
    return (
      <>
        <PageHeader title="Tableau Kanban" subtitle="Sélectionnez ou créez un projet pour afficher son tableau." />
        <EmptyState
          icon={<FolderOutlinedIcon />}
          title="Aucun projet disponible"
          description="Vous devez être membre d'un projet pour utiliser le tableau Kanban."
          action={
            <Button variant="contained" onClick={() => navigate('/projects')}>
              Aller aux projets
            </Button>
          }
        />
      </>
    );
  }

  if (error || !project) {
    return (
      <>
        <PageHeader title="Tableau Kanban" backTo="/projects" />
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

  const normalizedSearch = search.trim().toLowerCase();
  const filteredTasks = tasks.filter((task) => {
    if (normalizedSearch && !task.title.toLowerCase().includes(normalizedSearch)) {
      return false;
    }
    if (priorityFilter !== 'ALL' && task.priority !== priorityFilter) {
      return false;
    }
    if (mineOnly && task.assignee?.id !== user?.id) {
      return false;
    }
    if (!mineOnly && assigneeFilter !== 'ALL' && `${task.assignee?.id ?? ''}` !== assigneeFilter) {
      return false;
    }
    return true;
  });

  const filtersActive =
    search.trim() !== '' || priorityFilter !== 'ALL' || assigneeFilter !== 'ALL' || mineOnly;

  const doneCount = tasks.filter((t) => t.status === 'DONE').length;
  const progressPercent = tasks.length > 0 ? Math.round((doneCount / tasks.length) * 100) : project.progressPercent;

  return (
    <>
      <PageHeader
        title={`Kanban · ${project.name}`}
        subtitle="Glissez-déposez les cartes ou utilisez le menu pour faire évoluer le workflow."
        backTo={routeProjectId ? `/projects/${project.id}` : undefined}
        actions={
          <>
            <Chip
              label="Mes tâches"
              color={mineOnly ? 'primary' : 'default'}
              variant={mineOnly ? 'filled' : 'outlined'}
              onClick={() => setMineOnly((prev) => !prev)}
            />
            <Button variant="outlined" startIcon={<RefreshIcon />} onClick={() => void load()}>
              Actualiser
            </Button>
            {canManage && (
              <Button variant="contained" startIcon={<AddIcon />} onClick={() => setTaskDialog({ open: true })}>
                Nouvelle tâche
              </Button>
            )}
          </>
        }
      />

      <Paper sx={{ p: 2, mb: 2, border: '1px solid', borderColor: 'divider' }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1.5, mb: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <ProjectStatusChip status={project.status} />
            <Typography variant="body2" color="text.secondary">
              {doneCount} / {tasks.length} tâche(s) terminée(s)
            </Typography>
          </Box>
          <Typography variant="body2" sx={{ fontWeight: 700, color: 'primary.main' }}>
            {progressPercent}% complété
          </Typography>
        </Box>
        <LinearProgress
          variant="determinate"
          value={progressPercent}
          sx={{ height: 6, borderRadius: 3, bgcolor: '#E2E8F0' }}
        />
      </Paper>

      <Paper sx={{ p: 2, mb: 2.5, border: '1px solid', borderColor: 'divider' }}>
        <Box
          sx={{
            display: 'grid',
            gap: 1.5,
            gridTemplateColumns: {
              xs: '1fr',
              sm: availableProjects.length > 1
                ? 'minmax(0, 1.2fr) minmax(0, 1.4fr) minmax(0, 1fr) minmax(0, 1fr)'
                : 'minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr)',
            },
          }}
        >
          {availableProjects.length > 1 && (
            <TextField
              select
              label="Projet"
              value={`${project.id}`}
              onChange={(event) => {
                const nextId = Number(event.target.value);
                setSelectedProjectId(nextId);
                if (routeProjectId) {
                  navigate(`/projects/${nextId}/board`);
                }
              }}
            >
              {availableProjects.map((p) => (
                <MenuItem key={p.id} value={`${p.id}`}>
                  {p.name}
                </MenuItem>
              ))}
            </TextField>
          )}
          <TextField
            placeholder="Rechercher une tâche…"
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
            label="Priorité"
            value={priorityFilter}
            onChange={(event) => setPriorityFilter(event.target.value as 'ALL' | TaskPriority)}
          >
            <MenuItem value="ALL">Toutes</MenuItem>
            {PRIORITY_ORDER.map((priority) => (
              <MenuItem key={priority} value={priority}>
                {PRIORITY_LABELS[priority]}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="Responsable"
            value={mineOnly ? `${user?.id ?? ''}` : assigneeFilter}
            disabled={mineOnly}
            onChange={(event) => setAssigneeFilter(event.target.value)}
          >
            <MenuItem value="ALL">Tous</MenuItem>
            {members.map((member) => (
              <MenuItem key={member.id} value={`${member.id}`}>
                {fullName(member)}
              </MenuItem>
            ))}
          </TextField>
        </Box>
      </Paper>

      {filtersActive && filteredTasks.length === 0 && (
        <Alert severity="info" sx={{ mb: 2 }}>
          Aucune tâche ne correspond aux filtres sélectionnés.
        </Alert>
      )}

      {tasks.length === 0 && !filtersActive ? (
        <EmptyState
          title="Aucune tâche sur ce projet"
          description={canManage ? 'Créez une première tâche pour démarrer le suivi.' : 'Aucune tâche n’a encore été créée.'}
          action={
            canManage ? (
              <Button variant="contained" startIcon={<AddIcon />} onClick={() => setTaskDialog({ open: true })}>
                Créer une tâche
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Box
          sx={{
            display: 'grid',
            gap: 2,
            gridTemplateColumns: { xs: 'repeat(4, 270px)', lg: 'repeat(4, minmax(0, 1fr))' },
            overflowX: { xs: 'auto', lg: 'visible' },
            pb: { xs: 1, lg: 0 },
          }}
        >
          {STATUS_ORDER.map((status) => (
            <KanbanColumn
              key={status}
              status={status}
              tasks={filteredTasks.filter((task) => task.status === status)}
              draggingId={draggingId}
              isOver={dragOver === status}
              canCreate={canManage}
              isMovable={isMovable}
              onCreateInColumn={() => setTaskDialog({ open: true, status })}
              onDragStart={setDraggingId}
              onDragEnd={() => {
                setDraggingId(null);
                setDragOver(null);
              }}
              onDragEnter={() => setDragOver(status)}
              onDrop={() => {
                const task = tasks.find((item) => item.id === draggingId);
                if (task && isMovable(task)) {
                  void moveTask(task, status);
                } else {
                  setDraggingId(null);
                  setDragOver(null);
                }
              }}
              onOpen={(task) => navigate(`/tasks/${task.id}`)}
              onMove={(task, next) => void moveTask(task, next)}
            />
          ))}
        </Box>
      )}

      <TaskFormDialog
        open={taskDialog.open}
        projectId={project.id}
        members={members}
        initialStatus={taskDialog.status}
        onClose={() => setTaskDialog({ open: false })}
        onSaved={(task) => {
          setTasks((current) => [task, ...current]);
          setTaskDialog({ open: false });
        }}
      />
    </>
  );
}
