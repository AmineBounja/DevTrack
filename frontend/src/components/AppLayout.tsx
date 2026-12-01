import { useState } from 'react';
import { Link as RouterLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import AssignmentOutlinedIcon from '@mui/icons-material/AssignmentOutlined';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import FolderOutlinedIcon from '@mui/icons-material/FolderOutlined';
import GroupOutlinedIcon from '@mui/icons-material/GroupOutlined';
import LogoutOutlinedIcon from '@mui/icons-material/LogoutOutlined';
import MenuIcon from '@mui/icons-material/Menu';
import PersonOutlineOutlinedIcon from '@mui/icons-material/PersonOutlineOutlined';
import ViewKanbanOutlinedIcon from '@mui/icons-material/ViewKanbanOutlined';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Toolbar from '@mui/material/Toolbar';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useTheme } from '@mui/material/styles';
import { useAuth } from '../auth/AuthContext';
import { ROLE_COLORS, ROLE_LABELS } from '../labels';
import { SIDEBAR_WIDTH } from '../theme';
import { EntityAvatar } from './EntityAvatar';

interface NavItem {
  label: string;
  path: string;
  icon: typeof DashboardOutlinedIcon;
  section: 'workspace' | 'account';
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Tableau de bord', path: '/', icon: DashboardOutlinedIcon, section: 'workspace' },
  { label: 'Projets', path: '/projects', icon: FolderOutlinedIcon, section: 'workspace' },
  { label: 'Tableau Kanban', path: '/board', icon: ViewKanbanOutlinedIcon, section: 'workspace' },
  { label: 'Tâches', path: '/tasks', icon: AssignmentOutlinedIcon, section: 'workspace' },
  { label: 'Mon profil', path: '/profile', icon: PersonOutlineOutlinedIcon, section: 'account' },
  { label: 'Utilisateurs', path: '/admin/users', icon: GroupOutlinedIcon, section: 'account', adminOnly: true },
];

function selectedPath(pathname: string): string {
  if (pathname === '/') return '/';
  if (/^\/projects\/[^/]+\/board$/.test(pathname) || pathname === '/board') return '/board';
  if (pathname.startsWith('/projects')) return '/projects';
  if (pathname.startsWith('/tasks')) return '/tasks';
  if (pathname.startsWith('/profile')) return '/profile';
  if (pathname.startsWith('/admin')) return '/admin/users';
  return '';
}

function pageTitle(pathname: string): string {
  if (pathname === '/') return 'Tableau de bord';
  if (pathname === '/board' || /^\/projects\/[^/]+\/board$/.test(pathname)) return 'Tableau Kanban';
  if (/^\/projects\/[^/]+/.test(pathname)) return 'Détail du projet';
  if (pathname === '/projects') return 'Projets';
  if (/^\/tasks\/[^/]+$/.test(pathname)) return 'Détail de la tâche';
  if (pathname === '/tasks') return 'Tâches';
  if (pathname === '/profile') return 'Mon profil';
  if (pathname.startsWith('/admin/users')) return 'Gestion des utilisateurs';
  return 'DevTrack';
}

export function AppLayout() {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);

  if (!user) {
    return null;
  }

  const currentPath = selectedPath(location.pathname);
  const items = NAV_ITEMS.filter((item) => !item.adminOnly || user.role === 'ADMIN');
  const workspaceItems = items.filter((i) => i.section === 'workspace');
  const accountItems = items.filter((i) => i.section === 'account');

  const goTo = (path: string) => {
    setMobileOpen(false);
    navigate(path);
  };

  const handleLogout = () => {
    setMenuAnchor(null);
    logout();
    navigate('/login', { replace: true });
  };

  const renderNavList = (listItems: NavItem[]) =>
    listItems.map((item) => {
      const Icon = item.icon;
      const active = currentPath === item.path;
      return (
        <ListItemButton
          key={item.path}
          component={RouterLink}
          to={item.path}
          selected={active}
          onClick={() => setMobileOpen(false)}
          sx={{
            borderRadius: 2,
            mb: 0.5,
            py: 0.9,
            position: 'relative',
            color: active ? '#FFFFFF' : '#CBD5E1',
            '&.Mui-selected': {
              bgcolor: 'rgba(99,102,241,0.24)',
              '&::before': {
                content: '""',
                position: 'absolute',
                left: 0,
                top: 7,
                bottom: 7,
                width: 3,
                borderRadius: 2,
                bgcolor: '#818CF8',
              },
            },
            '&.Mui-selected:hover': { bgcolor: 'rgba(99,102,241,0.34)' },
            '&:hover': { bgcolor: 'rgba(148,163,184,0.12)' },
          }}
        >
          <ListItemIcon sx={{ color: active ? '#A5B4FC' : '#94A3B8', minWidth: 38 }}>
            <Icon fontSize="small" />
          </ListItemIcon>
          <ListItemText
            primary={
              <Typography component="span" sx={{ fontSize: 14, fontWeight: active ? 700 : 500 }}>
                {item.label}
              </Typography>
            }
          />
        </ListItemButton>
      );
    });

  const drawerContent = (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', bgcolor: '#0F172A', color: '#E2E8F0' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 2.5, py: 2.25 }}>
        <Box
          sx={{
            width: 38,
            height: 38,
            borderRadius: 2.25,
            background: 'linear-gradient(135deg, #6366F1 0%, #0EA5E9 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 800,
            fontSize: 19,
            color: '#fff',
            boxShadow: '0 6px 16px rgba(99, 102, 241, 0.35)',
          }}
        >
          D
        </Box>
        <Box>
          <Typography sx={{ fontWeight: 800, fontSize: 17.5, lineHeight: 1.1, color: '#F8FAFC' }}>
            DevTrack
          </Typography>
          <Typography sx={{ fontSize: 11.5, color: '#94A3B8', letterSpacing: 0.3 }}>
            Workspace Agile 2026
          </Typography>
        </Box>
        {isMobile && (
          <IconButton
            onClick={() => setMobileOpen(false)}
            sx={{ ml: 'auto', color: '#94A3B8' }}
            aria-label="Fermer le menu"
          >
            <ChevronLeftIcon />
          </IconButton>
        )}
      </Box>
      <Divider sx={{ borderColor: 'rgba(148,163,184,0.14)' }} />

      <Box sx={{ px: 1.5, py: 2, flexGrow: 1, overflowY: 'auto' }}>
        <Typography
          sx={{
            px: 1.5,
            mb: 0.75,
            fontSize: 10.5,
            fontWeight: 700,
            letterSpacing: 1,
            color: '#64748B',
            textTransform: 'uppercase',
          }}
        >
          Espace de travail
        </Typography>
        <List disablePadding>{renderNavList(workspaceItems)}</List>

        <Typography
          sx={{
            px: 1.5,
            mt: 2.5,
            mb: 0.75,
            fontSize: 10.5,
            fontWeight: 700,
            letterSpacing: 1,
            color: '#64748B',
            textTransform: 'uppercase',
          }}
        >
          Compte &amp; Équipe
        </Typography>
        <List disablePadding>{renderNavList(accountItems)}</List>
      </Box>

      <Box sx={{ p: 1.5, borderTop: '1px solid rgba(148,163,184,0.14)' }}>
        <Box
          onClick={() => goTo('/profile')}
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1.25,
            p: 1,
            borderRadius: 2,
            cursor: 'pointer',
            bgcolor: 'rgba(255,255,255,0.04)',
            '&:hover': { bgcolor: 'rgba(255,255,255,0.08)' },
          }}
        >
          <EntityAvatar firstName={user.firstName} lastName={user.lastName} id={user.id} size={34} />
          <Box sx={{ minWidth: 0, flexGrow: 1 }}>
            <Typography sx={{ fontSize: 13, fontWeight: 700, color: '#F8FAFC' }} noWrap>
              {user.firstName} {user.lastName}
            </Typography>
            <Typography sx={{ fontSize: 11, color: '#94A3B8' }} noWrap>
              {ROLE_LABELS[user.role]}
            </Typography>
          </Box>
        </Box>
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      <Drawer
        variant={isMobile ? 'temporary' : 'permanent'}
        open={isMobile ? mobileOpen : true}
        onClose={() => setMobileOpen(false)}
        ModalProps={{ keepMounted: true }}
        sx={{
          width: SIDEBAR_WIDTH,
          flexShrink: 0,
          '& .MuiDrawer-paper': {
            width: SIDEBAR_WIDTH,
            boxSizing: 'border-box',
            border: 'none',
          },
        }}
      >
        {drawerContent}
      </Drawer>

      <Box sx={{ flexGrow: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <Box
          component="header"
          sx={{
            position: 'sticky',
            top: 0,
            zIndex: theme.zIndex.appBar,
            bgcolor: 'rgba(255,255,255,0.92)',
            backdropFilter: 'blur(10px)',
            borderBottom: '1px solid',
            borderColor: 'divider',
          }}
        >
          <Toolbar sx={{ gap: 1.25, minHeight: { xs: 60, md: 66 } }}>
            {isMobile && (
              <IconButton onClick={() => setMobileOpen(true)} aria-label="Ouvrir le menu" edge="start">
                <MenuIcon />
              </IconButton>
            )}
            <Typography variant="h4" sx={{ fontSize: { xs: 16, md: 18 } }} noWrap>
              {pageTitle(location.pathname)}
            </Typography>
            <Box sx={{ flexGrow: 1 }} />
            {currentPath !== '/board' && (
              <Button
                size="small"
                variant="outlined"
                startIcon={<ViewKanbanOutlinedIcon />}
                onClick={() => navigate('/board')}
                sx={{ display: { xs: 'none', sm: 'inline-flex' } }}
              >
                Kanban
              </Button>
            )}
            <Chip
              size="small"
              label={ROLE_LABELS[user.role]}
              sx={{
                display: { xs: 'none', sm: 'inline-flex' },
                bgcolor: `${ROLE_COLORS[user.role]}14`,
                color: ROLE_COLORS[user.role],
                fontWeight: 700,
              }}
            />
            <Tooltip title={`${user.firstName} ${user.lastName} · ${ROLE_LABELS[user.role]}`}>
              <IconButton onClick={(event) => setMenuAnchor(event.currentTarget)} sx={{ p: 0.5 }}>
                <EntityAvatar firstName={user.firstName} lastName={user.lastName} id={user.id} size={36} />
              </IconButton>
            </Tooltip>
            <Menu
              anchorEl={menuAnchor}
              open={Boolean(menuAnchor)}
              onClose={() => setMenuAnchor(null)}
              anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
              transformOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
              <Box sx={{ px: 2, py: 1, minWidth: 220 }}>
                <Typography variant="subtitle2" noWrap>
                  {user.firstName} {user.lastName}
                </Typography>
                <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
                  {user.email}
                </Typography>
                <Typography variant="caption" color="primary" sx={{ fontWeight: 700 }}>
                  {ROLE_LABELS[user.role]}
                </Typography>
              </Box>
              <Divider />
              <MenuItem onClick={() => { setMenuAnchor(null); goTo('/profile'); }}>
                <Avatar sx={{ width: 24, height: 24, mr: 1.5, bgcolor: 'transparent', color: 'text.secondary' }}>
                  <PersonOutlineOutlinedIcon fontSize="small" />
                </Avatar>
                Mon profil
              </MenuItem>
              <MenuItem onClick={handleLogout}>
                <Avatar sx={{ width: 24, height: 24, mr: 1.5, bgcolor: 'transparent', color: 'error.main' }}>
                  <LogoutOutlinedIcon fontSize="small" />
                </Avatar>
                Se déconnecter
              </MenuItem>
            </Menu>
          </Toolbar>
        </Box>

        <Box component="main" sx={{ flexGrow: 1, p: { xs: 2, md: 3 }, minWidth: 0 }}>
          <Box sx={{ maxWidth: 1440, mx: 'auto' }}>
            <Outlet />
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
