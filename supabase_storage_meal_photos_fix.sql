-- ============================================================================
-- STOKE FITNESS APP — MEAL-PHOTOS STORAGE SECURITY REMEDIATION (FIX 1)
-- Target Active Supabase Project Reference: aydyorwlixmwyavqbiko
-- Target URL: https://aydyorwlixmwyavqbiko.supabase.co
--
-- IMPORTANT PRE-FLIGHT CHECK:
--   1. Confirm in your Supabase Dashboard URL that the project ref is:
--        aydyorwlixmwyavqbiko
--      Do NOT run this script against any other project.
--   2. Safe & Idempotent: Preserves all existing user meal photos & records.
--   3. Backs up existing storage.objects policies before replacing them.
-- ============================================================================

-- Step 0: Verify active database metadata & inspect current bucket/policies
SELECT
  current_database() AS database_name,
  current_user AS executed_by,
  NOW() AS executed_at;

SELECT id, name, public, file_size_limit, allowed_mime_types
FROM storage.buckets
WHERE id = 'meal-photos';

-- Step 1: Back up existing storage.objects policies before modifying them
CREATE TABLE IF NOT EXISTS public.storage_policy_backups (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  backed_up_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  schema_name TEXT NOT NULL,
  table_name TEXT NOT NULL,
  policy_name TEXT NOT NULL,
  permissive TEXT,
  roles TEXT[],
  cmd TEXT,
  qual TEXT,
  with_check TEXT
);

ALTER TABLE public.storage_policy_backups ENABLE ROW LEVEL SECURITY;
-- Admin/service_role only: no anon or authenticated select/write policies on backup table

INSERT INTO public.storage_policy_backups (
  schema_name, table_name, policy_name, permissive, roles, cmd, qual, with_check
)
SELECT
  schemaname,
  tablename,
  policyname,
  permissive,
  roles::text[],
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE schemaname = 'storage'
  AND tablename = 'objects'
  AND (
    policyname ILIKE '%meal%'
    OR COALESCE(qual, '') ILIKE '%meal-photos%'
    OR COALESCE(with_check, '') ILIKE '%meal-photos%'
  );

-- Step 2: Set meal-photos bucket strictly PRIVATE (no anonymous/public reads or listing)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'meal-photos',
  'meal-photos',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

-- Step 3: Ensure Row Level Security is enabled on storage.objects
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

-- Step 4: Drop all legacy / permissive meal-photos policies
DROP POLICY IF EXISTS "meal_photos_auth_upload" ON storage.objects;
DROP POLICY IF EXISTS "meal_photos_public_select" ON storage.objects;
DROP POLICY IF EXISTS "meal_photos_select_policy" ON storage.objects;
DROP POLICY IF EXISTS "meal_photos_insert_policy" ON storage.objects;
DROP POLICY IF EXISTS "meal_photos_update_policy" ON storage.objects;
DROP POLICY IF EXISTS "meal_photos_delete_policy" ON storage.objects;
DROP POLICY IF EXISTS "Public Access" ON storage.objects;
DROP POLICY IF EXISTS "Give anon users access to JPG images" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated uploads" ON storage.objects;
DROP POLICY IF EXISTS "Allow public read" ON storage.objects;

-- Dynamically drop any remaining storage.objects policy referencing 'meal-photos'
DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND (
        policyname ILIKE '%meal%'
        OR COALESCE(qual, '') ILIKE '%meal-photos%'
        OR COALESCE(with_check, '') ILIKE '%meal-photos%'
      )
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON storage.objects', pol.policyname);
  END LOOP;
END $$;

-- Step 5: Create strict authenticated folder-scoped policies: <auth.uid()>/<filename>
CREATE POLICY "meal_photos_select_own"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'meal-photos'
  AND auth.uid() IS NOT NULL
  AND (auth.uid())::text = (storage.foldername(name))[1]
);

CREATE POLICY "meal_photos_insert_own"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'meal-photos'
  AND auth.uid() IS NOT NULL
  AND (auth.uid())::text = (storage.foldername(name))[1]
);

CREATE POLICY "meal_photos_update_own"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'meal-photos'
  AND auth.uid() IS NOT NULL
  AND (auth.uid())::text = (storage.foldername(name))[1]
)
WITH CHECK (
  bucket_id = 'meal-photos'
  AND auth.uid() IS NOT NULL
  AND (auth.uid())::text = (storage.foldername(name))[1]
);

CREATE POLICY "meal_photos_delete_own"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'meal-photos'
  AND auth.uid() IS NOT NULL
  AND (auth.uid())::text = (storage.foldername(name))[1]
);

-- Step 6: Post-migration verification queries
SELECT id, name, public, file_size_limit, allowed_mime_types
FROM storage.buckets
WHERE id = 'meal-photos';

SELECT policyname, cmd, roles, qual, with_check
FROM pg_policies
WHERE schemaname = 'storage'
  AND tablename = 'objects'
  AND policyname LIKE 'meal_photos_%'
ORDER BY policyname;
