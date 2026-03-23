import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuthContext } from "@/contexts/AuthContext";
import CrmLayout from "@/components/crm/CrmLayout";
import { LoadingSpinner } from "@/components/ui/loading-spinner";

export default function CrmDashboard() {
  const { user, role, isLoading } = useAuthContext();
  const navigate = useNavigate();
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setTimedOut(true), 8000);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!isLoading && !user) {
      navigate("/crm/login");
    }
  }, [isLoading, user, navigate]);

  if (isLoading && !timedOut) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <LoadingSpinner />
      </div>
    );
  }

  if (!user) return null;

  if (role !== "platform_admin" && role !== ("sales" as any)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-muted-foreground">Geen toegang tot het CRM.</p>
      </div>
    );
  }

  return <CrmLayout role={role} />;
}
