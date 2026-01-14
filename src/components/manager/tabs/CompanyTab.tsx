import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { DocumentUpload } from '../DocumentUpload';
import { Save, Building2 } from 'lucide-react';

interface CompanyTabProps {
  companyId: string;
}

interface Company {
  id: string;
  name: string;
  btw_number: string | null;
  kbo_number: string;
  contact_email: string;
  contact_phone: string | null;
  status: string;
}

// Mock company for dev mode
const MOCK_COMPANY: Company = {
  id: 'DEV_MODE',
  name: 'Demo Taxi Co',
  btw_number: 'BE0123456789',
  kbo_number: '0123.456.789',
  contact_email: 'info@demotaxi.be',
  contact_phone: '+32 123 45 67 89',
  status: 'active',
};

export function CompanyTab({ companyId }: CompanyTabProps) {
  const isDevMode = companyId === 'DEV_MODE';
  const [company, setCompany] = useState<Company | null>(isDevMode ? MOCK_COMPANY : null);
  const [isLoading, setIsLoading] = useState(!isDevMode);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isDevMode) {
      fetchCompany();
    }
  }, [companyId, isDevMode]);

  const fetchCompany = async () => {
    const { data, error } = await supabase
      .from('companies')
      .select('*')
      .eq('id', companyId)
      .single();

    if (error) {
      toast.error('Kon bedrijfsgegevens niet laden');
    } else {
      setCompany(data);
    }
    setIsLoading(false);
  };

  const handleSave = async () => {
    if (!company) return;

    if (isDevMode) {
      toast.success('Bedrijfsgegevens opgeslagen (dev mode)');
      return;
    }

    setIsSaving(true);
    const { error } = await supabase
      .from('companies')
      .update({
        name: company.name,
        btw_number: company.btw_number,
        kbo_number: company.kbo_number,
        contact_email: company.contact_email,
        contact_phone: company.contact_phone,
      })
      .eq('id', companyId);

    if (error) {
      toast.error('Kon wijzigingen niet opslaan');
    } else {
      toast.success('Bedrijfsgegevens opgeslagen');
    }
    setIsSaving(false);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-green-500/20 text-green-500';
      case 'pending_validation': return 'bg-yellow-500/20 text-yellow-500';
      case 'suspended': return 'bg-red-500/20 text-red-500';
      default: return 'bg-gray-500/20 text-gray-500';
    }
  };

  if (isLoading) {
    return <div className="text-center py-8">Laden...</div>;
  }

  if (!company) {
    return <div className="text-center py-8 text-destructive">Bedrijf niet gevonden</div>;
  }

  return (
    <div className="space-y-6">
      {/* Company Info Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" />
              Bedrijfsgegevens
            </CardTitle>
            <Badge className={getStatusColor(company.status)}>
              {company.status === 'active' ? 'Actief' : 
               company.status === 'pending_validation' ? 'In behandeling' :
               company.status === 'suspended' ? 'Opgeschort' : company.status}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="name">Bedrijfsnaam</Label>
              <Input
                id="name"
                value={company.name}
                onChange={(e) => setCompany({ ...company, name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="kbo">KBO Nummer</Label>
              <Input
                id="kbo"
                value={company.kbo_number}
                onChange={(e) => setCompany({ ...company, kbo_number: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="btw">BTW Nummer</Label>
              <Input
                id="btw"
                value={company.btw_number || ''}
                onChange={(e) => setCompany({ ...company, btw_number: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Contact E-mail</Label>
              <Input
                id="email"
                type="email"
                value={company.contact_email}
                onChange={(e) => setCompany({ ...company, contact_email: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Telefoonnummer</Label>
              <Input
                id="phone"
                type="tel"
                value={company.contact_phone || ''}
                onChange={(e) => setCompany({ ...company, contact_phone: e.target.value })}
              />
            </div>
          </div>
          <Button onClick={handleSave} disabled={isSaving} className="mt-4">
            <Save className="h-4 w-4 mr-2" />
            {isSaving ? 'Opslaan...' : 'Opslaan'}
          </Button>
        </CardContent>
      </Card>

      {/* Documents Card */}
      <Card>
        <CardHeader>
          <CardTitle>Documenten</CardTitle>
        </CardHeader>
        <CardContent>
          <DocumentUpload
            entityType="company"
            entityId={companyId}
            documentTypes={['exploitatievergunning']}
          />
        </CardContent>
      </Card>
    </div>
  );
}
