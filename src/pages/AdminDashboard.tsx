import { useAuthContext } from '@/contexts/AuthContext';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { AdminLoginScreen } from '@/components/admin/AdminLoginScreen';
import { ProtectedRoute } from '@/components/ProtectedRoute';

const AdminContent = () => {
  const { signOut } = useAuthContext();
  return <AdminLayout onLogout={() => signOut()} />;
};

const AdminDashboard = () => {
  return (
    <ProtectedRoute
      requiredRoles={['platform_admin']}
      loginComponent={<AdminLoginScreen />}
    >
      <AdminContent />
    </ProtectedRoute>
  );
};

export default AdminDashboard;
