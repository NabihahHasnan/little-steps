
-- Little Steps: Storage Security Verification
-- Read-only queries. Does not modify any data.

-- Purpose of this file
-- It allows you to check your Supabase Storage configuration, including whether the bucket is private, existing upload/download/delete policies, file counts and recorded storage usage in MB.
This will also be useful when we test the annual receipt archive feature later.

-- 1. Check storage bucket configuration
SELECT
    id,
    name,
    public,
    ROUND(file_size_limit / 1048576.0, 2)
        AS max_file_size_mb,
    allowed_mime_types
FROM storage.buckets
ORDER BY name;

-- 2. Check storage security policies
SELECT
    policyname,
    cmd AS permission,
    roles,
    qual AS access_condition,
    with_check AS write_condition
FROM pg_policies
WHERE schemaname = 'storage'
AND tablename = 'objects'
ORDER BY policyname;

-- 3. Check storage usage by bucket
SELECT
    bucket_id,
    COUNT(*) AS total_files,
    ROUND(
        SUM(
            COALESCE((metadata->>'size')::numeric, 0)
        ) / 1048576.0, 2
    ) AS storage_used_mb
FROM storage.objects
GROUP BY bucket_id
ORDER BY bucket_id;
