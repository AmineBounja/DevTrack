import { createTheme } from '@mui/material/styles';

const HEADING_FONT = '"Plus Jakarta Sans", "Inter", "Segoe UI", system-ui, sans-serif';

export const theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: '#4F46E5',
      dark: '#4338CA',
      light: '#818CF8',
      contrastText: '#FFFFFF',
    },
    secondary: {
      main: '#0EA5E9',
    },
    background: {
      default: '#F8FAFC',
      paper: '#FFFFFF',
    },
    text: {
      primary: '#0F172A',
      secondary: '#64748B',
    },
    success: { main: '#16A34A' },
    warning: { main: '#D97706' },
    error: { main: '#DC2626' },
    divider: '#E2E8F0',
  },
  shape: {
    borderRadius: 12,
  },
  typography: {
    fontFamily: '"Inter", "Segoe UI", system-ui, -apple-system, sans-serif',
    h1: { fontFamily: HEADING_FONT, fontWeight: 800, fontSize: '1.85rem', letterSpacing: '-0.025em' },
    h2: { fontFamily: HEADING_FONT, fontWeight: 700, fontSize: '1.5rem', letterSpacing: '-0.02em' },
    h3: { fontFamily: HEADING_FONT, fontWeight: 700, fontSize: '1.15rem', letterSpacing: '-0.015em' },
    h4: { fontFamily: HEADING_FONT, fontWeight: 700, fontSize: '1.05rem', letterSpacing: '-0.01em' },
    h5: { fontFamily: HEADING_FONT, fontWeight: 700, fontSize: '0.95rem' },
    h6: { fontFamily: HEADING_FONT, fontWeight: 700, fontSize: '0.9rem' },
    button: { textTransform: 'none', fontWeight: 600 },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: '#F8FAFC',
          WebkitFontSmoothing: 'antialiased',
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
          boxShadow: '0 1px 2px rgba(15, 23, 42, 0.03)',
        },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          borderRadius: 10,
          textTransform: 'none',
          fontWeight: 600,
          transition: 'all 0.15s ease',
        },
      },
    },
    MuiCard: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: {
          border: '1px solid #E2E8F0',
          boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        head: {
          fontWeight: 600,
          fontSize: '0.78rem',
          textTransform: 'uppercase',
          letterSpacing: '0.04em',
          color: '#475569',
          backgroundColor: '#F8FAFC',
          whiteSpace: 'nowrap',
        },
      },
    },
    MuiTableRow: {
      styleOverrides: {
        root: {
          '&.MuiTableRow-hover:hover': {
            backgroundColor: '#F8FAFF',
          },
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: { fontWeight: 600 },
      },
    },
    MuiTextField: {
      defaultProps: { size: 'small' },
    },
    MuiSelect: {
      defaultProps: { size: 'small' },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 16,
          boxShadow: '0 24px 48px -12px rgba(15, 23, 42, 0.18)',
        },
      },
    },
  },
});

export const SIDEBAR_WIDTH = 264;
