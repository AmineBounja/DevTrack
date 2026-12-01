import { useNavigate } from 'react-router-dom';
import Button from '@mui/material/Button';
import { EmptyState } from '../components/EmptyState';

export function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <EmptyState
      title="Page introuvable (404)"
      description="La page demandée n'existe pas ou a été déplacée."
      action={
        <Button variant="contained" onClick={() => navigate('/')}>
          Retour au tableau de bord
        </Button>
      }
    />
  );
}
