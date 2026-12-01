import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import FolderOutlinedIcon from '@mui/icons-material/FolderOutlined';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import SearchIcon from '@mui/icons-material/Search';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import LinearProgress from '@mui/material/LinearProgress';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Pagination from '@mui/material/Pagination';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { deleteProject, listProjects } from '../api/projects';
import { fetchDirectory } from '../api/users';
import { errorMessage } from '../api/client';
import type { Page, Project, UserSummary } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { ProjectStatusChip } from '../components/Chips';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { EntityAvatar } from '../components/EntityAvatar';
import { useFeedback } from '../components/FeedbackProvider';
import { SectionLoader } from '../components/Loaders';
import { PageHeader } from '../components/PageHeader';
import { ProjectFormDialog } from '../components/ProjectFormDialog';
import { formatDate, fullName, searchAware } from '../utils';

const PAGE_SIZE = 9;

interface ProjectCardProps {
  project: Project;
  manageable: boolean;
  onOpen: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

function ProjectCard({ project, manageable, onOpen, onEdit, onDelete }: ProjectCardProps) {
  const [anchor, setAnchor] = useState<null | HTMLElement>(null);

  return (
    <Card
      onClick={onOpen}
      sx={{
        p: 2.5,
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        cursor: 'pointer',
        transition: 'box-shadow .15s ease, transform .15s ease',
        '&:hover': { boxShadow: '0 10px 30px rgba(15,23,42,0.08)', transform: 'translateY(-2px)' },
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1 }}>
        <ProjectStatusChip status={project.status} />
        {manageable && (
          <>
            <IconButton
              size="small"
              onClick={(event) => {
                event.stopPropagation();
                setAnchor(event.currentTarget);
              }}
              aria-label="Actions du projet"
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
                  onEdit();
                }}
              >
                <EditOutlinedIcon fontSize="small" sx={{ mr: 1.5 }} />
                Modifier
              </MenuItem>
              <MenuItem
                onClick={() => {
                  setAnchor(null);
                  onDelete();
                }}
                sx={{ color: 'error.main' }}
              >
                <DeleteOutlinedIcon fontSize="small" sx={{ mr: 1.5 }} />
                Supprimer
              </MenuItem>
            </Menu>
          </>
        )}
      </Box>

      <Typography variant="h4" sx={{ mt: 1.5, mb: 0.5 }}>
        {project.name}
      </Typography>
      <Typography
        variant="body2"
        color="text.secondary"
        sx={{
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
          minHeight: 40,
        }}
      >
        {project.description}
      </Typography>

      <Box sx={{ mt: 'auto', pt: 2 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
          <Typography variant="caption" color="text.secondary">
            Avancement
          </Typography>
          <Typography variant="caption" sx={{ fontWeight: 700 }}>
            {project.progressPercent}%
          </Typography>
        </Box>
        <LinearProgress
          variant="determinate"
          value={project.progressPercent}
          sx={{
            height: 7,
            borderRadius: 4,
            bgcolor: '#EEF2F7',
            '& .MuiLinearProgress-bar': {
              borderRadius: 4,
              bgcolor: project.status === 'COMPLETED' ? 'success.main' : project.status === 'OVERDUE' ? 'error.main' : 'primary.main',
            },
          }}
        />
        <Stack direction="row" spacing={1} sx={{ mt: 2, alignItems: 'center' }}>
          <EntityAvatar
            firstName={project.manager.firstName}
            lastName={project.manager.lastName}
            id={project.manager.id}
            size={28}
          />
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
              Chef de projet
            </Typography>
            <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
              {fullName(project.manager)}
            </Typography>
          </Box>
        </Stack>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 2, gap: 1 }}>
          <Typography variant="caption" color="text.secondary">
            {project.taskCount} tâche(s) · {project.doneTaskCount} terminée(s)
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {project.memberCount} membre(s)
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 0.75, gap: 1 }}>
          <Typography variant="caption" color="text.secondary">
            Début : {formatDate(project.startDate)}
          </Typography>
          <Typography variant="caption" color={project.status === 'OVERDUE' ? 'error.main' : 'text.secondary'}>
            Limite : {formatDate(project.dueDate)}
          </Typography>
        </Box>
      </Box>
    </Card>
  );
}

export function ProjectsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const feedback = useFeedback();
  const canCreate = user?.role === 'ADMIN' || user?.role === 'PROJECT_MANAGER';
  const isAdmin = user?.role === 'ADMIN';

  const [data, setData] = useState<Page<Project> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [page, setPage] = useState(0);
  const [directory, setDirectory] = useState<UserSummary[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await listProjects({ search: searchAware(appliedSearch), page, size: PAGE_SIZE }));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [appliedSearch, page]);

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
    if (!isAdmin) {
      return;
    }
    fetchDirectory()
      .then(setDirectory)
      .catch(() => setDirectory([]));
  }, [isAdmin]);

  const canManage = (project: Project) => user?.role === 'ADMIN' || project.manager.id === user?.id;

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (project: Project) => {
    setEditing(project);
    setFormOpen(true);
  };

  const handleSaved = () => {
    const wasEditing = Boolean(editing);
    setFormOpen(false);
    setEditing(null);
    if (!wasEditing) {
      setSearch('');
      setAppliedSearch('');
    }
    if (page !== 0) {
      setPage(0);
    } else {
      void load();
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) {
      return;
    }
    setDeleting(true);
    try {
      await deleteProject(deleteTarget.id);
      feedback.success('Projet supprimé ainsi que ses tâches et commentaires.');
      setDeleteTarget(null);
      if (data && data.content.length === 1 && page > 0) {
        setPage(page - 1);
      } else {
        void load();
      }
    } catch (err) {
      feedback.error(errorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Projets"
        subtitle="Tous les projets auxquels vous avez accès."
        actions={
          canCreate ? (
            <Button variant="contained" startIcon={<AddIcon />} onClick={openCreate}>
              Nouveau projet
            </Button>
          ) : undefined
        }
      />

      <Box sx={{ display: 'flex', gap: 2, mb: 2.5, flexWrap: 'wrap', alignItems: 'center' }}>
        <TextField
          placeholder="Rechercher un projet…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          sx={{ maxWidth: 380, flexGrow: 1, bgcolor: 'background.paper' }}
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
        {data && (
          <Typography variant="body2" color="text.secondary">
            {data.totalElements} projet(s)
          </Typography>
        )}
      </Box>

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
        <SectionLoader label="Chargement des projets…" />
      ) : data && data.content.length === 0 ? (
        <EmptyState
          icon={<FolderOutlinedIcon />}
          title={appliedSearch ? 'Aucun projet trouvé' : 'Aucun projet pour le moment'}
          description={
            appliedSearch
              ? 'Essayez un autre terme de recherche.'
              : canCreate
                ? 'Créez votre premier projet pour organiser les tâches de votre équipe.'
                : "Vous n'êtes encore membre d'aucun projet."
          }
          action={
            canCreate && !appliedSearch ? (
              <Button variant="contained" startIcon={<AddIcon />} onClick={openCreate}>
                Créer un projet
              </Button>
            ) : undefined
          }
        />
      ) : (
        data && (
          <>
            <Box
              sx={{
                display: 'grid',
                gap: 2.5,
                gridTemplateColumns: {
                  xs: '1fr',
                  md: 'repeat(2, minmax(0, 1fr))',
                  xl: 'repeat(3, minmax(0, 1fr))',
                },
              }}
            >
              {data.content.map((project) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  manageable={canManage(project)}
                  onOpen={() => navigate(`/projects/${project.id}`)}
                  onEdit={() => openEdit(project)}
                  onDelete={() => setDeleteTarget(project)}
                />
              ))}
            </Box>
            {data.totalPages > 1 && (
              <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}>
                <Pagination
                  count={data.totalPages}
                  page={page + 1}
                  onChange={(_, value) => setPage(value - 1)}
                  color="primary"
                />
              </Box>
            )}
          </>
        )
      )}

      <ProjectFormDialog
        open={formOpen}
        project={editing}
        directory={directory}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onSaved={handleSaved}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Supprimer ce projet ?"
        message={`Le projet « ${deleteTarget?.name ?? ''} », ses tâches et ses commentaires seront définitivement supprimés.`}
        confirmLabel="Supprimer"
        destructive
        loading={deleting}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </>
  );
}
