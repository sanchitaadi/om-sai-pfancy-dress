-- ============================================================================
-- Om Sai Fancy Dress - Migration 003: Supabase Realtime & Costume Photo Storage
-- ============================================================================

-- 1. Enable Realtime publication for dashboard notifications & tracking links
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.dashboard_notifications;
    EXCEPTION WHEN duplicate_object THEN NULL; END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.tracking_links;
    EXCEPTION WHEN duplicate_object THEN NULL; END;
  END IF;
END $$;

-- 2. Storage Bucket for Costume Photos (public read, staff/owner write)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'costume-photos',
  'costume-photos',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Storage RLS Policies
DROP POLICY IF EXISTS costume_photos_public_read ON storage.objects;
CREATE POLICY costume_photos_public_read ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'costume-photos');

DROP POLICY IF EXISTS costume_photos_staff_upload ON storage.objects;
CREATE POLICY costume_photos_staff_upload ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'costume-photos'
    AND public.is_staff_or_owner()
  );

DROP POLICY IF EXISTS costume_photos_staff_update ON storage.objects;
CREATE POLICY costume_photos_staff_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'costume-photos' AND public.is_staff_or_owner())
  WITH CHECK (bucket_id = 'costume-photos' AND public.is_staff_or_owner());

DROP POLICY IF EXISTS costume_photos_staff_delete ON storage.objects;
CREATE POLICY costume_photos_staff_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'costume-photos' AND public.is_staff_or_owner());
