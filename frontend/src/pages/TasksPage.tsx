import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AddIcon from '@mui/icons-material/Add';
import FilterListIcon from '@mui/icons-material/FilterList';
import SearchIcon from '@mui/icons-material/Search';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import InputAdornment from '@mui/material/InputAdornment';
import LinearProgress from '@mui/material/LinearProgress';
import MenuItem from '@mui/material/MenuItem';
import Pagination from '@mui/material/Pagination';
import Paper from '@mui/material/Paper';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { listTasks } from '../api/tasks';
import { listProjects } from '../api/projects';
import { fetchDirectory } from '../api/users';
import { errorMessage } from '../api/client';
import type { Page, Project, Task, TaskPriority, TaskStatus, UserSummary } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { PriorityChip, StatusChip } from '../components/Chips';
import { EmptyState } from '../components/EmptyState';
import { EntityAvatar } from '../components/EntityAvatar';
import { SectionLoader } from '../components/Loaders';
import { PageHeader } from '../components/PageHeader';
import { TaskFormDialog } from '../components/TaskFormDialog';
import {
  PRIORITY_LABELS,
  PRIORITY_ORDER,
  STATUS_LABELS,
  STATUS_ORDER,
} from '../labels';
import { formatDate, fullName, isTaskOverdue, searchAware } from '../utils';

const PAGE_SIZE = 10;

export function TasksPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const canCreate = user?.role === 'ADMIN' || user?.role === 'PROJECT_MANAGER';

  const [data, setData] = useState<Page<Task> | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [directory, setDirectory] = useState<UserSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | TaskStatus>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | TaskPriority>('ALL');
  const [projectFilter, setProjectFilter] = useState('ALL');
  const [assigneeFilter, setAssigneeFilter] = useState('ALL');
  const [sort, setSort] = useState('createdAt,desc');
  const [mineOnly, setMineOnly] = useState(false);
  const [page, setPage] = useState(0);
  const [taskDialogOpen, setTaskDialogOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(
        await listTasks({
          projectId: projectFilter === 'ALL' ? undefined : Number(projectFilter),
          status: statusFilter === 'ALL' ? undefined : statusFilter,
          priority: priorityFilter === 'ALL' ? undefined : priorityFilter,
          assigneeId: mineOnly
            ? user?.id
            : assigneeFilter === 'ALL'
              ? undefined
              : Number(assigneeFilter),
          search: searchAware(appliedSearch),
          page,
          size: PAGE_SIZE,
          sort,
        }),
      );
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [projectFilter, statusFilter, priorityFilter, mineOnly, assigneeFilter, appliedSearch, page, sort, user?.id]);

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
  }, [statusFilter, priorityFilter, projectFilter, assigneeFilter, mineOnly, sort]);

  useEffect(() => {
    listProjects({ size: 100 })
      .then((result) => setProjects(result.content))
      .catch(() => setProjects([]));
  }, []);

  useEffect(() => {
    if (user && (user.role === 'ADMIN' || user.role === 'PROJECT_MANAGER')) {
      fetchDirectory()
        .then(setDirectory)
        .catch(() => setDirectory([]));
    }
  }, [user]);

  const assigneeOptions = useMemo(() => {
    const map = new Map<number, UserSummary>();
    if (user) {
      map.set(user.id, {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role,
      });
    }
    directory.forEach((candidate) => map.set(candidate.id, candidate));
    data?.content.forEach((task) => {
      if (task.assignee) {
        map.set(task.assignee.id, task.assignee);
      }
    });
    return [...map.values()].sort((left, right) =>
      `${left.firstName} ${left.lastName}`.localeCompare(`${right.firstName} ${right.lastName}`, 'fr'),
    );
  }, [directory, data, user]);

  const manageableProjects = useMemo(
    () =>
      user?.role === 'ADMIN'
        ? projects
        : projects.filter((p) => p.manager.id === user?.id),
    [projects, user],
  );

  const filtersActive =
    search.trim() !== '' ||
    statusFilter !== 'ALL' ||
    priorityFilter !== 'ALL' ||
    projectFilter !== 'ALL' ||
    assigneeFilter !== 'ALL' ||
    mineOnly;

  const resetFilters = () => {
    setSearch('');
    setAppliedSearch('');
    setStatusFilter('ALL');
    setPriorityFilter('ALL');
    setProjectFilter('ALL');
    setAssigneeFilter('ALL');
    setMineOnly(false);
    setPage(0);
  };

  return (
    <>
      <PageHeader
        title="Tâches"
        subtitle={data ? `${data.totalElements} tâche(s) accessible(s)` : 'Suivi de toutes les tâches de vos projets.'}
        actions={
          <>
            <Chip
              label="Mes tâches"
              color={mineOnly ? 'primary' : 'default'}
              variant={mineOnly ? 'filled' : 'outlined'}
              onClick={() => setMineOnly((previous) => !previous)}
              onDelete={mineOnly ? () => setMineOnly(false) : undefined}
            />
            {canCreate && manageableProjects.length > 0 && (
              <Button variant="contained" startIcon={<AddIcon />} onClick={() => setTaskDialogOpen(true)}>
                Nouvelle tâche
              </Button>
            )}
          </>
        }
      />

      <Paper sx={{ p: 2, mb: 2.5, border: '1px solid', borderColor: 'divider' }}>
        <Box
          sx={{
            display: 'grid',
            gap: 1.5,
            gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(6, minmax(0, 1fr))' },
          }}
        >
          <TextField
            placeholder="Rechercher par titre…"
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
            label="Projet"
            value={projectFilter}
            onChange={(event) => setProjectFilter(event.target.value)}
          >
            <MenuItem value="ALL">Tous les projets</MenuItem>
            {projects.map((project) => (
              <MenuItem key={project.id} value={`${project.id}`}>
                {project.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="Statut"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as 'ALL' | TaskStatus)}
          >
            <MenuItem value="ALL">Tous les statuts</MenuItem>
            {STATUS_ORDER.map((status) => (
              <MenuItem key={status} value={status}>
                {STATUS_LABELS[status]}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="Priorité"
            value={priorityFilter}
            onChange={(event) => setPriorityFilter(event.target.value as 'ALL' | TaskPriority)}
          >
            <MenuItem value="ALL">Toutes les priorités</MenuItem>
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
            onChange={(event) => {
              setMineOnly(false);
              setAssigneeFilter(event.target.value);
            }}
            disabled={mineOnly}
          >
            <MenuItem value="ALL">Tous les responsables</MenuItem>
            {assigneeOptions.map((candidate) => (
              <MenuItem key={candidate.id} value={`${candidate.id}`}>
                {fullName(candidate)}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="Tri"
            value={sort}
            onChange={(event) => setSort(event.target.value)}
          >
            <MenuItem value="createdAt,desc">Plus récentes</MenuItem>
            <MenuItem value="dueDate,asc">Échéance proche</MenuItem>
            <MenuItem value="priority,desc">Priorité décroissante</MenuItem>
            <MenuItem value="title,asc">Titre (A-Z)</MenuItem>
          </TextField>
        </Box>
        {filtersActive && (
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 1.5 }}>
            <Button size="small" startIcon={<FilterListIcon />} onClick={resetFilters}>
              Réinitialiser les filtres
            </Button>
          </Box>
        )}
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
        <SectionLoader label="Chargement des tâches…" />
      ) : data && data.content.length === 0 ? (
        <EmptyState
          title={filtersActive ? 'Aucune tâche pour ces filtres' : 'Aucune tâche'}
          description={
            filtersActive
              ? 'Modifiez ou réinitialisez les filtres pour élargir la recherche.'
              : 'Les tâches créées dans vos projets apparaîtront ici.'
          }
          action={
            filtersActive ? (
              <Button variant="outlined" onClick={resetFilters}>
                Réinitialiser les filtres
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
                    <TableCell>Tâche</TableCell>
                    <TableCell>Projet</TableCell>
                    <TableCell>Priorité</TableCell>
                    <TableCell>Statut</TableCell>
                    <TableCell>Responsable</TableCell>
                    <TableCell>Échéance</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {data.content.map((task) => {
                    const overdue = isTaskOverdue(task);
                    return (
                      <TableRow
                        key={task.id}
                        hover
                        onClick={() => navigate(`/tasks/${task.id}`)}
                        sx={{ cursor: 'pointer' }}
                      >
                        <TableCell sx={{ maxWidth: 360 }}>
                          <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
                            #{task.id} · {task.title}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            Créée le {formatDate(task.createdAt)}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" noWrap>
                            {task.projectName}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <PriorityChip priority={task.priority} />
                        </TableCell>
                        <TableCell>
                          <StatusChip status={task.status} />
                        </TableCell>
                        <TableCell>
                          {task.assignee ? (
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              <EntityAvatar
                                firstName={task.assignee.firstName}
                                lastName={task.assignee.lastName}
                                id={task.assignee.id}
                                size={28}
                              />
                              <Typography variant="body2" noWrap>
                                {fullName(task.assignee)}
                              </Typography>
                            </Box>
                          ) : (
                            <Typography variant="caption" color="text.secondary">
                              Non assignée
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" color={overdue ? 'error.main' : 'text.primary'} sx={{ fontWeight: overdue ? 700 : 400 }}>
                            {formatDate(task.dueDate)}
                          </Typography>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>
            {data.totalPages > 1 && (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
                <Pagination
                  count={data.totalPages}
                  page={page + 1}
                  onChange={(_, value) => setPage(value - 1)}
                  color="primary"
                />
              </Box>
            )}
          </Paper>
        )
      )}

      <TaskFormDialog
        open={taskDialogOpen}
        projects={manageableProjects}
        onClose={() => setTaskDialogOpen(false)}
        onSaved={() => {
          setTaskDialogOpen(false);
          void load();
        }}
      />
    </>
  );
}
