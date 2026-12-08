-- Little Steps v3.2: run once (safe to rerun). No records are deleted.
-- Existing attendance rows without sessionKey remain unchanged.
BEGIN;
CREATE UNIQUE INDEX IF NOT EXISTS family_records_class_session_v32
ON public.family_records (child_id, (data->>'link'), (data->>'sessionKey'))
WHERE kind='attendance' AND COALESCE(data->>'link','')<>''
  AND COALESCE(data->>'sessionKey','')<>'';

-- Validate class links and serialize package credit changes. Existing legacy
-- records without class/package metadata are not altered by the migration.
CREATE OR REPLACE FUNCTION public.validate_class_record_v32()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE
  class_id uuid;
  package_id uuid;
  pkg public.family_records%ROWTYPE;
  used bigint;
  capacity numeric;
  actual_date text;
BEGIN
  IF NEW.kind NOT IN ('attendance','payment') THEN RETURN NEW; END IF;
  IF TG_OP='UPDATE' AND NEW.data IS NOT DISTINCT FROM OLD.data THEN RETURN NEW; END IF;
  IF COALESCE(NEW.data->>'link','')<>'' THEN
    class_id := (NEW.data->>'link')::uuid;
    IF NOT EXISTS (SELECT 1 FROM public.family_records r WHERE r.id=class_id AND r.child_id=NEW.child_id AND r.kind='class') THEN
      RAISE EXCEPTION 'Linked class must belong to this child';
    END IF;
  END IF;
  IF NEW.kind='attendance' AND COALESCE(NEW.data->>'sessionKey','')<>'' THEN
    IF class_id IS NULL THEN RAISE EXCEPTION 'A class is required'; END IF;
    -- Lock class to serialize legacy/new attendance duplicate checks.
    PERFORM 1 FROM public.family_records WHERE id=class_id FOR UPDATE;
    IF EXISTS (SELECT 1 FROM public.family_records r WHERE r.kind='attendance' AND r.child_id=NEW.child_id AND r.id<>NEW.id AND r.data->>'link'=class_id::text AND COALESCE(NULLIF(r.data->>'sessionKey',''),r.data->>'day')=NEW.data->>'sessionKey') THEN
      RAISE EXCEPTION 'Attendance already exists for this session';
    END IF;
    IF NEW.data->>'chargeSession'='Yes' THEN
      IF COALESCE(NEW.data->>'packageId','')='' THEN RAISE EXCEPTION 'Choose a package'; END IF;
      package_id := (NEW.data->>'packageId')::uuid;
      SELECT * INTO pkg FROM public.family_records WHERE id=package_id AND child_id=NEW.child_id AND kind='payment' FOR UPDATE;
      IF NOT FOUND OR pkg.data->>'feeType' IS DISTINCT FROM 'Class package' OR pkg.data->>'link' IS DISTINCT FROM class_id::text THEN RAISE EXCEPTION 'Invalid package for this class'; END IF;
      capacity := COALESCE(NULLIF(pkg.data->>'packageSessions',''),'0')::numeric;
      actual_date := COALESCE(NULLIF(NEW.data->>'replacementDate',''),NEW.data->>'day');
      IF actual_date < pkg.data->>'day' OR (COALESCE(pkg.data->>'packageExpiry','')<>'' AND actual_date>pkg.data->>'packageExpiry') THEN RAISE EXCEPTION 'Session outside package validity'; END IF;
      IF NEW.data->>'status' IN ('Scheduled','Replacement planned','Rescheduled') THEN RAISE EXCEPTION 'Cannot charge a pending session'; END IF;
      SELECT count(*) INTO used FROM public.family_records r WHERE r.kind='attendance' AND r.child_id=NEW.child_id AND r.id<>NEW.id AND r.data->>'packageId'=package_id::text AND r.data->>'chargeSession'='Yes';
      IF used>=capacity THEN RAISE EXCEPTION 'No package credits remain'; END IF;
    END IF;
  END IF;
  IF NEW.kind='payment' THEN
    SELECT count(*) INTO used FROM public.family_records r WHERE r.kind='attendance' AND r.child_id=NEW.child_id AND r.data->>'packageId'=NEW.id::text AND r.data->>'chargeSession'='Yes';
    IF NEW.data->>'feeType'='Class package' AND class_id IS NOT NULL THEN
      capacity := COALESCE(NULLIF(NEW.data->>'packageSessions',''),'0')::numeric;
      IF capacity<1 OR capacity<>trunc(capacity) OR capacity<used THEN RAISE EXCEPTION 'Package must contain enough whole session credits'; END IF;
      IF EXISTS (SELECT 1 FROM public.family_records r WHERE r.kind='attendance' AND r.child_id=NEW.child_id AND r.data->>'packageId'=NEW.id::text AND r.data->>'chargeSession'='Yes' AND (r.data->>'link' IS DISTINCT FROM class_id::text OR COALESCE(NULLIF(r.data->>'replacementDate',''),r.data->>'day')<NEW.data->>'day' OR (COALESCE(NEW.data->>'packageExpiry','')<>'' AND COALESCE(NULLIF(r.data->>'replacementDate',''),r.data->>'day')>NEW.data->>'packageExpiry'))) THEN RAISE EXCEPTION 'Package changes conflict with existing charged sessions'; END IF;
    ELSIF used>0 THEN RAISE EXCEPTION 'A used package must remain linked to its class'; END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS family_class_validation_v32 ON public.family_records;
CREATE TRIGGER family_class_validation_v32 BEFORE INSERT OR UPDATE ON public.family_records
FOR EACH ROW EXECUTE FUNCTION public.validate_class_record_v32();
COMMIT;
