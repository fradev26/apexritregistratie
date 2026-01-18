-- Functie die voertuigstatus update naar 'active' bij nieuwe actieve toewijzing
CREATE OR REPLACE FUNCTION public.update_vehicle_status_on_assignment()
RETURNS TRIGGER AS $$
BEGIN
  -- Bij INSERT of UPDATE waar is_active = true
  IF NEW.is_active = true THEN
    UPDATE public.vehicles 
    SET status = 'active', updated_at = now()
    WHERE id = NEW.vehicle_id 
    AND status = 'draft';
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Trigger op assignments tabel
CREATE TRIGGER trigger_update_vehicle_status_on_assignment
  AFTER INSERT OR UPDATE ON public.assignments
  FOR EACH ROW
  EXECUTE FUNCTION public.update_vehicle_status_on_assignment();