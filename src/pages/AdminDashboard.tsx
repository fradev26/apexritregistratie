import { useAuth } from '@/hooks/useAuth';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import { ProtectedRoute } from '@/components/ProtectedRoute';

const AdminLoginPrompt = () => {
  const navigate = useNavigate();
  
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
};

const AdminContent = () => {
  const { signOut } = useAuth();
  return <AdminLayout onLogout={() => signOut()} />;
};

const AdminDashboard = () => {
  return (
    <ProtectedRoute
      requiredRoles={['platform_admin']}
      loginComponent={<AdminLoginPrompt />}
    >
      <AdminContent />
    </ProtectedRoute>
  );
};

export default AdminDashboard;
