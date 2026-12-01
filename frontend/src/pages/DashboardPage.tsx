import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AssignmentOutlinedIcon from '@mui/icons-material/AssignmentOutlined';
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined';
import ChatBubbleOutlinedIcon from '@mui/icons-material/ChatBubbleOutlined';
import FolderOutlinedIcon from '@mui/icons-material/FolderOutlined';
import ScheduleIcon from '@mui/icons-material/Schedule';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import ViewKanbanOutlinedIcon from '@mui/icons-material/ViewKanbanOutlined';
import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import LinearProgress from '@mui/material/LinearProgress';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { fetchDashboard } from '../api/dashboard';
import { listProjects } from '../api/projects';
import { listTasks } from '../api/tasks';
import { errorMessage } from '../api/client';
import type { Activity, Dashboard, Project, Task } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { PriorityChip, ProjectStatusChip, StatusChip } from '../components/Chips';
import { EmptyState } from '../components/EmptyState';
import { EntityAvatar } from '../components/EntityAvatar';
import { SectionLoader } from '../components/Loaders';
import { PageHeader } from '../components/PageHeader';
import { StatCard } from '../components/StatCard';
import {
  PRIORITY_LABELS,
  PRIORITY_ORDER,
  PRIORITY_STYLES,
  STATUS_LABELS,
  STATUS_ORDER,
  STATUS_STYLES,
} from '../labels';
import { formatDate, fullName, isTaskOverdue, relativeDate } from '../utils';

function ActivityIcon({ activity }: { activity: Activity }) {
  const comment = activity.type === 'COMMENT';
  return (
    <Box
      sx={{
        width: 34,
        height: 34,
        borderRadius: 2,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        bgcolor: comment ? '#E0F2FE' : '#EEF2FF',
        color: comment ? '#0369A1' : '#4F46E5',
      }}
    >
      {comment ? <ChatBubbleOutlinedIcon fontSize="small" /> : <AssignmentOutlinedIcon fontSize="small" />}
    </Box>
  );
}

export function DashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [data, setData] = useState<Dashboard | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [myTasks, setMyTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [dashboardData, projectPage, taskPage] = await Promise.all([
        fetchDashboard(),
        listProjects({ size: 4 }),
        user
          ? listTasks({ assigneeId: user.id, size: 12, sort: 'dueDate,asc' })
          : Promise.resolve({ content: [] as Task[], page: 0, size: 0, totalElements: 0, totalPages: 0 }),
      ]);
      setData(dashboardData);
      setProjects(projectPage.content);
      setMyTasks(taskPage.content.filter((t) => t.status !== 'DONE').slice(0, 5));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const statusData = STATUS_ORDER.map((status) => ({
    key: status,
    name: STATUS_LABELS[status],
    value: data?.tasksByStatus?.[status] ?? 0,
    color: STATUS_STYLES[status].accent,
  }));

  const priorityData = PRIORITY_ORDER.map((priority) => ({
    key: priority,
    name: PRIORITY_LABELS[priority],
    value: data?.tasksByPriority?.[priority] ?? 0,
    color: PRIORITY_STYLES[priority].color,
  }));

  const completionRate =
    data && data.totalTasks > 0 ? Math.round((data.doneTasks / data.totalTasks) * 100) : 0;

  const today = new Date().toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <>
      <PageHeader
        title={`Bonjour, ${user?.firstName ?? ''}`}
        subtitle={`Synthèse de vos projets et livrables au ${today}.`}
        actions={
          <>
            <Button variant="outlined" onClick={() => navigate('/board')} startIcon={<ViewKanbanOutlinedIcon />}>
              Tableau Kanban
            </Button>
            <Button variant="contained" onClick={() => navigate('/projects')} startIcon={<FolderOutlinedIcon />}>
              Voir les projets
            </Button>
          </>
        }
      />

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
        <SectionLoader label="Calcul des statistiques…" />
      ) : (
        data && (
          <Stack spacing={3}>
            <Paper
              sx={{
                p: 2.5,
                border: '1px solid',
                borderColor: 'divider',
                background: 'linear-gradient(135deg, #FFFFFF 0%, #F8FAFF 100%)',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 2.5,
              }}
            >
              <Box sx={{ minWidth: 240, flexGrow: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.75 }}>
                  <Typography variant="h4">Avancement global des livrables</Typography>
                  <Chip size="small" color="primary" label={`${completionRate}%`} />
                  {data.overdueTasks > 0 && (
                    <Chip
                      size="small"
                      color="error"
                      variant="outlined"
                      label={`${data.overdueTasks} tâche(s) en retard`}
                    />
                  )}
                </Box>
                <LinearProgress
                  variant="determinate"
                  value={completionRate}
                  sx={{ height: 8, borderRadius: 4, bgcolor: '#E2E8F0', maxWidth: 520 }}
                />
              </Box>
              <Stack direction="row" spacing={1.5}>
                <Button size="small" variant="outlined" onClick={() => navigate('/tasks')}>
                  Toutes les tâches ({data.totalTasks})
                </Button>
              </Stack>
            </Paper>

            <Box
              sx={{
                display: 'grid',
                gap: 2,
                gridTemplateColumns: {
                  xs: 'repeat(2, minmax(0, 1fr))',
                  sm: 'repeat(3, minmax(0, 1fr))',
                  lg: 'repeat(6, minmax(0, 1fr))',
                },
              }}
            >
              <StatCard label="Projets" value={data.totalProjects} icon={<FolderOutlinedIcon />} color="#4F46E5" />
              <StatCard label="Projets actifs" value={data.activeProjects} icon={<TrendingUpIcon />} color="#0EA5E9" />
              <StatCard label="Tâches" value={data.totalTasks} icon={<AssignmentOutlinedIcon />} color="#6D28D9" />
              <StatCard label="Terminées" value={data.doneTasks} icon={<CheckCircleOutlinedIcon />} color="#16A34A" />
              <StatCard label="En cours" value={data.inProgressTasks} icon={<ScheduleIcon />} color="#D97706" />
              <StatCard label="En retard" value={data.overdueTasks} icon={<WarningAmberOutlinedIcon />} color="#DC2626" />
            </Box>

            <Box
              sx={{
                display: 'grid',
                gap: 3,
                gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1.3fr) minmax(0, 1fr)' },
              }}
            >
              <Paper sx={{ p: 3, border: '1px solid', borderColor: 'divider' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                  <Box>
                    <Typography variant="h3">Projets en cours</Typography>
                    <Typography variant="body2" color="text.secondary">
                      Accès rapide aux tableaux Kanban et équipes
                    </Typography>
                  </Box>
                  <Button size="small" onClick={() => navigate('/projects')}>
                    Tous les projets
                  </Button>
                </Box>
                {projects.length === 0 ? (
                  <EmptyState title="Aucun projet" description="Les projets accessibles apparaîtront ici." />
                ) : (
                  <Box
                    sx={{
                      display: 'grid',
                      gap: 1.5,
                      gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
                    }}
                  >
                    {projects.map((project) => (
                      <Paper
                        key={project.id}
                        variant="outlined"
                        sx={{
                          p: 2,
                          borderRadius: 2.5,
                          cursor: 'pointer',
                          transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
                          '&:hover': { borderColor: 'primary.main', boxShadow: '0 6px 18px rgba(15,23,42,0.06)' },
                        }}
                        onClick={() => navigate(`/projects/${project.id}`)}
                      >
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                          <ProjectStatusChip status={project.status} />
                          <Typography variant="caption" sx={{ fontWeight: 700, color: 'primary.main' }}>
                            {project.progressPercent}%
                          </Typography>
                        </Box>
                        <Typography variant="h5" noWrap sx={{ mb: 0.5 }}>
                          {project.name}
                        </Typography>
                        <LinearProgress
                          variant="determinate"
                          value={project.progressPercent}
                          sx={{ height: 6, borderRadius: 3, bgcolor: '#EEF2F7', mb: 1.25 }}
                        />
                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, minWidth: 0 }}>
                            <EntityAvatar
                              firstName={project.manager.firstName}
                              lastName={project.manager.lastName}
                              id={project.manager.id}
                              size={22}
                            />
                            <Typography variant="caption" color="text.secondary" noWrap>
                              {fullName(project.manager)}
                            </Typography>
                          </Box>
                          <Button
                            size="small"
                            onClick={(event) => {
                              event.stopPropagation();
                              navigate(`/projects/${project.id}/board`);
                            }}
                            sx={{ minWidth: 'auto', px: 1, fontSize: 12 }}
                          >
                            Kanban
                          </Button>
                        </Box>
                      </Paper>
                    ))}
                  </Box>
                )}
              </Paper>

              <Paper sx={{ p: 3, border: '1px solid', borderColor: 'divider' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
                  <Box>
                    <Typography variant="h3">Mes tâches prioritaires</Typography>
                    <Typography variant="body2" color="text.secondary">
                      Vos prochaines échéances actives
                    </Typography>
                  </Box>
                  <Button size="small" onClick={() => navigate('/tasks')}>
                    Voir tout
                  </Button>
                </Box>
                {myTasks.length === 0 ? (
                  <EmptyState
                    title="Aucune tâche en attente"
                    description="Vous êtes à jour sur toutes vos tâches assignées."
                  />
                ) : (
                  <Stack divider={<Divider flexItem />}>
                    {myTasks.map((task) => {
                      const overdue = isTaskOverdue(task);
                      return (
                        <Box
                          key={task.id}
                          onClick={() => navigate(`/tasks/${task.id}`)}
                          sx={{
                            py: 1.25,
                            px: 0.75,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 1.25,
                            cursor: 'pointer',
                            borderRadius: 1,
                            '&:hover': { bgcolor: '#F8FAFC' },
                          }}
                        >
                          <Box sx={{ minWidth: 0 }}>
                            <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
                              {task.title}
                            </Typography>
                            <Typography variant="caption" color="text.secondary" noWrap>
                              {task.projectName} ·{' '}
                              <Box
                                component="span"
                                sx={{ color: overdue ? 'error.main' : 'inherit', fontWeight: overdue ? 700 : 400 }}
                              >
                                {task.dueDate ? formatDate(task.dueDate) : 'Sans échéance'}
                              </Box>
                            </Typography>
                          </Box>
                          <Stack direction="row" spacing={0.75} sx={{ flexShrink: 0 }}>
                            <PriorityChip priority={task.priority} />
                            <StatusChip status={task.status} />
                          </Stack>
                        </Box>
                      );
                    })}
                  </Stack>
                )}
              </Paper>
            </Box>

            <Box
              sx={{
                display: 'grid',
                gap: 3,
                gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) minmax(0, 1fr)' },
              }}
            >
              <Paper sx={{ p: 3, border: '1px solid', borderColor: 'divider' }}>
                <Typography variant="h3" sx={{ mb: 0.5 }}>
                  Répartition par statut
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  {data.totalTasks} tâche(s) sur les projets accessibles
                </Typography>
                {data.totalTasks === 0 ? (
                  <EmptyState title="Aucune tâche" description="Les statistiques apparaîtront dès la création de tâches." />
                ) : (
                  <>
                    <ResponsiveContainer width="100%" height={240}>
                      <PieChart>
                        <Pie
                          data={statusData}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={58}
                          outerRadius={95}
                          paddingAngle={3}
                          stroke="none"
                        >
                          {statusData.map((entry) => (
                            <Cell key={entry.key} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                    <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1.5, justifyContent: 'center' }}>
                      {statusData.map((entry) => (
                        <Box key={entry.key} sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                          <Box sx={{ width: 9, height: 9, borderRadius: '50%', bgcolor: entry.color }} />
                          <Typography variant="caption" color="text.secondary">
                            {entry.name} ({entry.value})
                          </Typography>
                        </Box>
                      ))}
                    </Stack>
                  </>
                )}
              </Paper>

              <Paper sx={{ p: 3, border: '1px solid', borderColor: 'divider' }}>
                <Typography variant="h3" sx={{ mb: 0.5 }}>
                  Répartition par priorité
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  Charge par niveau d'urgence
                </Typography>
                {data.totalTasks === 0 ? (
                  <EmptyState title="Aucune tâche" description="Les statistiques apparaîtront dès la création de tâches." />
                ) : (
                  <ResponsiveContainer width="100%" height={272}>
                    <BarChart data={priorityData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                      <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={12} />
                      <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={12} />
                      <Tooltip cursor={{ fill: 'rgba(79,70,229,0.06)' }} />
                      <Bar dataKey="value" name="Tâches" radius={[6, 6, 0, 0]} maxBarSize={54}>
                        {priorityData.map((entry) => (
                          <Cell key={entry.key} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </Paper>
            </Box>

            <Paper sx={{ p: 3, border: '1px solid', borderColor: 'divider' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                <Typography variant="h3">Dernières activités</Typography>
                <Button size="small" onClick={() => navigate('/tasks')}>
                  Toutes les tâches
                </Button>
              </Box>
              {data.recentActivities.length === 0 ? (
                <EmptyState
                  title="Aucune activité récente"
                  description="Les créations, modifications et commentaires apparaîtront ici."
                />
              ) : (
                <Stack divider={<Divider flexItem />}>
                  {data.recentActivities.map((activity, index) => (
                    <Box
                      key={`${activity.type}-${activity.taskId}-${index}`}
                      onClick={() => navigate(`/tasks/${activity.taskId}`)}
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1.5,
                        py: 1.4,
                        px: 0.75,
                        cursor: 'pointer',
                        borderRadius: 1,
                        '&:hover': { bgcolor: '#F8FAFC' },
                      }}
                    >
                      <ActivityIcon activity={activity} />
                      <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                        <Typography variant="body2" noWrap>
                          {activity.message}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {activity.actor} · {relativeDate(activity.occurredAt)}
                        </Typography>
                      </Box>
                      <Typography variant="caption" color="text.secondary" noWrap sx={{ display: { xs: 'none', sm: 'block' } }}>
                        {activity.taskTitle}
                      </Typography>
                    </Box>
                  ))}
                </Stack>
              )}
            </Paper>
          </Stack>
        )
      )}
    </>
  );
}
