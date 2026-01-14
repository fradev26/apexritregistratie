import { useAuth } from '@/hooks/useAuth';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';

const AdminDashboard = () => {
  const { user, role, isLoading, signOut } = useAuth();
  const navigate = useNavigate();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-primary mb-2">APEX Admin</h1>
          <p className="text-muted-foreground">Laden...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-4">
          <h1 className="text-3xl font-bold text-primary mb-2">APEX Admin</h1>
          <p className="text-muted-foreground">Log in om verder te gaan</p>
          <Button onClick={() => navigate('/manager')}>
            Ga naar login
          </Button>
        </div>
      </div>
    );
  }

  if (role !== 'platform_admin') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-destructive mb-2">Geen toegang</h1>
          <p className="text-muted-foreground mb-4">
            U heeft geen toegang tot het admin dashboard.
          </p>
          <button
            onClick={() => signOut()}
            className="text-primary underline"
          >
            Uitloggen
          </button>
        </div>
      </div>
    );
  }

  return <AdminLayout onLogout={() => signOut()} />;
};

export default AdminDashboard;
