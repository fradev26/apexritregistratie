
-- Create enum for user roles
CREATE TYPE public.app_role AS ENUM ('platform_admin', 'company_manager', 'driver');

-- Create enum for document/entity status
CREATE TYPE public.entity_status AS ENUM ('draft', 'pending_validation', 'active', 'suspended', 'expired', 'rejected');

-- Create enum for document types
CREATE TYPE public.company_document_type AS ENUM ('exploitatievergunning');
CREATE TYPE public.driver_document_type AS ENUM ('passport_id', 'rijbewijs', 'bestuurderspas');
CREATE TYPE public.vehicle_document_type AS ENUM ('keuringsbewijs', 'papieren_wagen', 'exploitatievergunning');

-- ============================================
-- COMPANIES TABLE
-- ============================================
CREATE TABLE public.companies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    btw_number TEXT,
    kbo_number TEXT NOT NULL,
    contact_email TEXT NOT NULL,
    contact_phone TEXT,
    status public.entity_status NOT NULL DEFAULT 'draft',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;

-- ============================================
-- COMPANY DOCUMENTS TABLE
-- ============================================
CREATE TABLE public.company_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
    document_type public.company_document_type NOT NULL,
    file_url TEXT NOT NULL,
    expiry_date DATE,
    status public.entity_status NOT NULL DEFAULT 'pending_validation',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.company_documents ENABLE ROW LEVEL SECURITY;

-- ============================================
-- USER ROLES TABLE
-- ============================================
CREATE TABLE public.user_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role public.app_role NOT NULL,
    company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    UNIQUE (user_id, role)
);

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- ============================================
-- DRIVERS TABLE
-- ============================================
CREATE TABLE public.drivers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    date_of_birth DATE,
    bestuurderspasnummer TEXT,
    status public.entity_status NOT NULL DEFAULT 'draft',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.drivers ENABLE ROW LEVEL SECURITY;

-- ============================================
-- DRIVER DOCUMENTS TABLE
-- ============================================
CREATE TABLE public.driver_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    driver_id UUID NOT NULL REFERENCES public.drivers(id) ON DELETE CASCADE,
    document_type public.driver_document_type NOT NULL,
    file_url TEXT NOT NULL,
    expiry_date DATE,
    status public.entity_status NOT NULL DEFAULT 'pending_validation',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.driver_documents ENABLE ROW LEVEL SECURITY;

-- ============================================
-- VEHICLES TABLE
-- ============================================
CREATE TABLE public.vehicles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
    nummerplaat TEXT NOT NULL UNIQUE,
    brand TEXT,
    model TEXT,
    status public.entity_status NOT NULL DEFAULT 'draft',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;

-- ============================================
-- VEHICLE DOCUMENTS TABLE
-- ============================================
CREATE TABLE public.vehicle_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vehicle_id UUID NOT NULL REFERENCES public.vehicles(id) ON DELETE CASCADE,
    document_type public.vehicle_document_type NOT NULL,
    file_url TEXT NOT NULL,
    expiry_date DATE,
    status public.entity_status NOT NULL DEFAULT 'pending_validation',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.vehicle_documents ENABLE ROW LEVEL SECURITY;

-- ============================================
-- ASSIGNMENTS TABLE (Chauffeur <-> Voertuig)
-- ============================================
CREATE TABLE public.assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    driver_id UUID NOT NULL REFERENCES public.drivers(id) ON DELETE RESTRICT,
    vehicle_id UUID NOT NULL REFERENCES public.vehicles(id) ON DELETE RESTRICT,
    start_date DATE NOT NULL DEFAULT CURRENT_DATE,
    end_date DATE,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;

-- ============================================
-- RIDES TABLE
-- ============================================
CREATE TABLE public.rides (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    driver_id UUID NOT NULL REFERENCES public.drivers(id) ON DELETE RESTRICT,
    vehicle_id UUID NOT NULL REFERENCES public.vehicles(id) ON DELETE RESTRICT,
    company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE RESTRICT,
    ritnummer TEXT NOT NULL,
    chiron_correlation_id TEXT,
    chiron_status TEXT,
    start_time TIMESTAMP WITH TIME ZONE,
    end_time TIMESTAMP WITH TIME ZONE,
    start_lat DOUBLE PRECISION,
    start_lng DOUBLE PRECISION,
    end_lat DOUBLE PRECISION,
    end_lng DOUBLE PRECISION,
    distance DOUBLE PRECISION,
    cost DOUBLE PRECISION,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.rides ENABLE ROW LEVEL SECURITY;

-- ============================================
-- SECURITY DEFINER FUNCTION FOR ROLE CHECKING
-- ============================================
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.user_roles
        WHERE user_id = _user_id
          AND role = _role
    )
$$;

-- Function to get user's company_id
CREATE OR REPLACE FUNCTION public.get_user_company_id(_user_id UUID)
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT company_id
    FROM public.user_roles
    WHERE user_id = _user_id
    LIMIT 1
$$;

-- Function to get driver's company_id
CREATE OR REPLACE FUNCTION public.get_driver_company_id(_user_id UUID)
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT company_id
    FROM public.drivers
    WHERE user_id = _user_id
    LIMIT 1
$$;

-- ============================================
-- UPDATE TIMESTAMP TRIGGER
-- ============================================
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Apply trigger to all tables with updated_at
CREATE TRIGGER update_companies_updated_at BEFORE UPDATE ON public.companies FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_company_documents_updated_at BEFORE UPDATE ON public.company_documents FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_drivers_updated_at BEFORE UPDATE ON public.drivers FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_driver_documents_updated_at BEFORE UPDATE ON public.driver_documents FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_vehicles_updated_at BEFORE UPDATE ON public.vehicles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_vehicle_documents_updated_at BEFORE UPDATE ON public.vehicle_documents FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_assignments_updated_at BEFORE UPDATE ON public.assignments FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================
-- RLS POLICIES
-- ============================================

-- USER_ROLES policies
CREATE POLICY "Users can view their own roles" ON public.user_roles FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Platform admins can manage all roles" ON public.user_roles FOR ALL USING (public.has_role(auth.uid(), 'platform_admin'));

-- COMPANIES policies
CREATE POLICY "Company managers can view their own company" ON public.companies FOR SELECT USING (
    id = public.get_user_company_id(auth.uid()) OR public.has_role(auth.uid(), 'platform_admin')
);
CREATE POLICY "Company managers can update their own company" ON public.companies FOR UPDATE USING (
    id = public.get_user_company_id(auth.uid()) OR public.has_role(auth.uid(), 'platform_admin')
);
CREATE POLICY "Platform admins can insert companies" ON public.companies FOR INSERT WITH CHECK (public.has_role(auth.uid(), 'platform_admin'));
CREATE POLICY "Platform admins can delete companies" ON public.companies FOR DELETE USING (public.has_role(auth.uid(), 'platform_admin'));

-- COMPANY_DOCUMENTS policies
CREATE POLICY "Company managers can view their company documents" ON public.company_documents FOR SELECT USING (
    company_id = public.get_user_company_id(auth.uid()) OR public.has_role(auth.uid(), 'platform_admin')
);
CREATE POLICY "Company managers can insert their company documents" ON public.company_documents FOR INSERT WITH CHECK (
    company_id = public.get_user_company_id(auth.uid()) OR public.has_role(auth.uid(), 'platform_admin')
);
CREATE POLICY "Company managers can update their company documents" ON public.company_documents FOR UPDATE USING (
    company_id = public.get_user_company_id(auth.uid()) OR public.has_role(auth.uid(), 'platform_admin')
);
CREATE POLICY "Company managers can delete their company documents" ON public.company_documents FOR DELETE USING (
    company_id = public.get_user_company_id(auth.uid()) OR public.has_role(auth.uid(), 'platform_admin')
);

-- DRIVERS policies
CREATE POLICY "Company managers can view their drivers" ON public.drivers FOR SELECT USING (
    company_id = public.get_user_company_id(auth.uid()) OR 
    user_id = auth.uid() OR 
    public.has_role(auth.uid(), 'platform_admin')
);
CREATE POLICY "Company managers can insert drivers" ON public.drivers FOR INSERT WITH CHECK (
    company_id = public.get_user_company_id(auth.uid()) OR public.has_role(auth.uid(), 'platform_admin')
);
CREATE POLICY "Company managers can update their drivers" ON public.drivers FOR UPDATE USING (
    company_id = public.get_user_company_id(auth.uid()) OR public.has_role(auth.uid(), 'platform_admin')
);
CREATE POLICY "Company managers can delete their drivers" ON public.drivers FOR DELETE USING (
    company_id = public.get_user_company_id(auth.uid()) OR public.has_role(auth.uid(), 'platform_admin')
);

-- DRIVER_DOCUMENTS policies
CREATE POLICY "View driver documents" ON public.driver_documents FOR SELECT USING (
    EXISTS (
        SELECT 1 FROM public.drivers d 
        WHERE d.id = driver_id 
        AND (d.company_id = public.get_user_company_id(auth.uid()) OR d.user_id = auth.uid())
    ) OR public.has_role(auth.uid(), 'platform_admin')
);
CREATE POLICY "Insert driver documents" ON public.driver_documents FOR INSERT WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.drivers d 
        WHERE d.id = driver_id 
        AND d.company_id = public.get_user_company_id(auth.uid())
    ) OR public.has_role(auth.uid(), 'platform_admin')
);
CREATE POLICY "Update driver documents" ON public.driver_documents FOR UPDATE USING (
    EXISTS (
        SELECT 1 FROM public.drivers d 
        WHERE d.id = driver_id 
        AND d.company_id = public.get_user_company_id(auth.uid())
    ) OR public.has_role(auth.uid(), 'platform_admin')
);
CREATE POLICY "Delete driver documents" ON public.driver_documents FOR DELETE USING (
    EXISTS (
        SELECT 1 FROM public.drivers d 
        WHERE d.id = driver_id 
        AND d.company_id = public.get_user_company_id(auth.uid())
    ) OR public.has_role(auth.uid(), 'platform_admin')
);

-- VEHICLES policies
CREATE POLICY "Company managers can view their vehicles" ON public.vehicles FOR SELECT USING (
    company_id = public.get_user_company_id(auth.uid()) OR 
    company_id = public.get_driver_company_id(auth.uid()) OR
    public.has_role(auth.uid(), 'platform_admin')
);
CREATE POLICY "Company managers can insert vehicles" ON public.vehicles FOR INSERT WITH CHECK (
    company_id = public.get_user_company_id(auth.uid()) OR public.has_role(auth.uid(), 'platform_admin')
);
CREATE POLICY "Company managers can update their vehicles" ON public.vehicles FOR UPDATE USING (
    company_id = public.get_user_company_id(auth.uid()) OR public.has_role(auth.uid(), 'platform_admin')
);
CREATE POLICY "Company managers can delete their vehicles" ON public.vehicles FOR DELETE USING (
    company_id = public.get_user_company_id(auth.uid()) OR public.has_role(auth.uid(), 'platform_admin')
);

-- VEHICLE_DOCUMENTS policies
CREATE POLICY "View vehicle documents" ON public.vehicle_documents FOR SELECT USING (
    EXISTS (
        SELECT 1 FROM public.vehicles v 
        WHERE v.id = vehicle_id 
        AND (v.company_id = public.get_user_company_id(auth.uid()) OR v.company_id = public.get_driver_company_id(auth.uid()))
    ) OR public.has_role(auth.uid(), 'platform_admin')
);
CREATE POLICY "Insert vehicle documents" ON public.vehicle_documents FOR INSERT WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.vehicles v 
        WHERE v.id = vehicle_id 
        AND v.company_id = public.get_user_company_id(auth.uid())
    ) OR public.has_role(auth.uid(), 'platform_admin')
);
CREATE POLICY "Update vehicle documents" ON public.vehicle_documents FOR UPDATE USING (
    EXISTS (
        SELECT 1 FROM public.vehicles v 
        WHERE v.id = vehicle_id 
        AND v.company_id = public.get_user_company_id(auth.uid())
    ) OR public.has_role(auth.uid(), 'platform_admin')
);
CREATE POLICY "Delete vehicle documents" ON public.vehicle_documents FOR DELETE USING (
    EXISTS (
        SELECT 1 FROM public.vehicles v 
        WHERE v.id = vehicle_id 
        AND v.company_id = public.get_user_company_id(auth.uid())
    ) OR public.has_role(auth.uid(), 'platform_admin')
);

-- ASSIGNMENTS policies
CREATE POLICY "View assignments" ON public.assignments FOR SELECT USING (
    EXISTS (
        SELECT 1 FROM public.drivers d 
        WHERE d.id = driver_id 
        AND (d.company_id = public.get_user_company_id(auth.uid()) OR d.user_id = auth.uid())
    ) OR public.has_role(auth.uid(), 'platform_admin')
);
CREATE POLICY "Insert assignments" ON public.assignments FOR INSERT WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.drivers d 
        WHERE d.id = driver_id 
        AND d.company_id = public.get_user_company_id(auth.uid())
    ) OR public.has_role(auth.uid(), 'platform_admin')
);
CREATE POLICY "Update assignments" ON public.assignments FOR UPDATE USING (
    EXISTS (
        SELECT 1 FROM public.drivers d 
        WHERE d.id = driver_id 
        AND d.company_id = public.get_user_company_id(auth.uid())
    ) OR public.has_role(auth.uid(), 'platform_admin')
);

-- RIDES policies (read-only after creation, immutable)
CREATE POLICY "View rides" ON public.rides FOR SELECT USING (
    company_id = public.get_user_company_id(auth.uid()) OR 
    company_id = public.get_driver_company_id(auth.uid()) OR
    public.has_role(auth.uid(), 'platform_admin')
);
CREATE POLICY "Insert rides" ON public.rides FOR INSERT WITH CHECK (
    company_id = public.get_driver_company_id(auth.uid()) OR public.has_role(auth.uid(), 'platform_admin')
);

-- ============================================
-- STORAGE BUCKET FOR DOCUMENTS
-- ============================================
INSERT INTO storage.buckets (id, name, public) VALUES ('documents', 'documents', false);

-- Storage policies
CREATE POLICY "Company managers can view their documents" ON storage.objects FOR SELECT USING (
    bucket_id = 'documents' AND (
        (storage.foldername(name))[1] = public.get_user_company_id(auth.uid())::text OR
        public.has_role(auth.uid(), 'platform_admin')
    )
);

CREATE POLICY "Company managers can upload documents" ON storage.objects FOR INSERT WITH CHECK (
    bucket_id = 'documents' AND (
        (storage.foldername(name))[1] = public.get_user_company_id(auth.uid())::text OR
        public.has_role(auth.uid(), 'platform_admin')
    )
);

CREATE POLICY "Company managers can update their documents" ON storage.objects FOR UPDATE USING (
    bucket_id = 'documents' AND (
        (storage.foldername(name))[1] = public.get_user_company_id(auth.uid())::text OR
        public.has_role(auth.uid(), 'platform_admin')
    )
);

CREATE POLICY "Company managers can delete their documents" ON storage.objects FOR DELETE USING (
    bucket_id = 'documents' AND (
        (storage.foldername(name))[1] = public.get_user_company_id(auth.uid())::text OR
        public.has_role(auth.uid(), 'platform_admin')
    )
);
