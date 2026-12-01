import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import Snackbar from '@mui/material/Snackbar';

type Severity = 'success' | 'error' | 'info' | 'warning';

interface FeedbackContextValue {
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
}

const FeedbackContext = createContext<FeedbackContextValue | null>(null);

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [snack, setSnack] = useState<{
    open: boolean;
    message: string;
    severity: Severity;
  }>({ open: false, message: '', severity: 'success' });

  const show = useCallback((message: string, severity: Severity) => {
    setSnack({ open: true, message, severity });
  }, []);

  const value = useMemo<FeedbackContextValue>(
    () => ({
      success: (message) => show(message, 'success'),
      error: (message) => show(message, 'error'),
      info: (message) => show(message, 'info'),
    }),
    [show],
  );

  const close = () => setSnack((previous) => ({ ...previous, open: false }));

  return (
    <FeedbackContext.Provider value={value}>
      {children}
      <Snackbar
        open={snack.open}
        autoHideDuration={4000}
        onClose={close}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity={snack.severity} variant="filled" onClose={close} sx={{ width: '100%' }}>
          {snack.message}
        </Alert>
      </Snackbar>
    </FeedbackContext.Provider>
  );
}

export function useFeedback(): FeedbackContextValue {
  const context = useContext(FeedbackContext);
  if (!context) {
    throw new Error('useFeedback doit être utilisé dans un FeedbackProvider.');
  }
  return context;
}
