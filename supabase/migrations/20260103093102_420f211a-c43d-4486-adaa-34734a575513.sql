-- Fix function search path for update_updated_at_column
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Fix function search path for update_building_unit_count
CREATE OR REPLACE FUNCTION public.update_building_unit_count()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        UPDATE public.buildings SET total_units = total_units + 1 WHERE id = NEW.building_id;
    ELSIF TG_OP = 'DELETE' THEN
        UPDATE public.buildings SET total_units = total_units - 1 WHERE id = OLD.building_id;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SET search_path = public;