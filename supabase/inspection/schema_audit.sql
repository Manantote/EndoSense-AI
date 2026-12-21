-- =============================================================================
-- EndoSense AI — Read-Only Live Database Metadata Audit Script
-- =============================================================================
-- Purpose : Inspect schemas, tables, columns, constraints, indexes, RLS status,
--           policies, privileges, triggers, functions, enums, views, extensions,
--           and Supabase migration history WITHOUT reading any patient data,
--           email addresses, credentials, password hashes, or tokens.
--
-- Safety  : 100% READ-ONLY (SELECT statements only). Safe to run in Supabase
--           Dashboard -> SQL Editor on the shared development project.
-- =============================================================================

-- 1. Project database context (safe metadata only)
SELECT
  current_database() AS database_name,
  current_user AS session_user,
  version() AS postgres_version,
  current_setting('TimeZone') AS server_timezone;

-- 2. Installed extensions
SELECT
  extname,
  extversion,
  nspname AS schema_name
FROM pg_extension e
JOIN pg_namespace n ON n.oid = e.extnamespace
ORDER BY extname;

-- 3. Non-system schemas
SELECT schema_name
FROM information_schema.schemata
WHERE schema_name NOT LIKE 'pg_%'
  AND schema_name <> 'information_schema'
ORDER BY schema_name;

-- 4. Application tables & views in public schema
SELECT
  table_schema,
  table_name,
  table_type
FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_type, table_name;

-- 5. All columns, types, nullability, and defaults in public schema
SELECT
  table_name,
  ordinal_position,
  column_name,
  udt_name,
  data_type,
  character_maximum_length,
  numeric_precision,
  numeric_scale,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_schema = 'public'
ORDER BY table_name, ordinal_position;

-- 6. Primary keys, unique constraints, foreign keys, and check constraints
SELECT
  n.nspname AS schema_name,
  c.relname AS table_name,
  con.conname AS constraint_name,
  CASE con.contype
    WHEN 'p' THEN 'PRIMARY KEY'
    WHEN 'u' THEN 'UNIQUE'
    WHEN 'f' THEN 'FOREIGN KEY'
    WHEN 'c' THEN 'CHECK'
    WHEN 'x' THEN 'EXCLUSION'
    ELSE con.contype::text
  END AS constraint_type,
  pg_get_constraintdef(con.oid) AS definition
FROM pg_constraint con
JOIN pg_class c ON c.oid = con.conrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
ORDER BY c.relname, con.contype, con.conname;

-- 7. Indexes in public schema
SELECT
  tablename,
  indexname,
  indexdef
FROM pg_indexes
WHERE schemaname = 'public'
ORDER BY tablename, indexname;

-- 8. Row Level Security (RLS) status on public tables
SELECT
  n.nspname AS schema_name,
  c.relname AS table_name,
  c.relrowsecurity AS rls_enabled,
  c.relforcerowsecurity AS rls_forced
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind IN ('r', 'p')
ORDER BY c.relname;

-- 9. Existing RLS policies in public schema
SELECT
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual AS using_expression,
  with_check AS with_check_expression
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;

-- 10. Table-level privileges for anon, authenticated, public, service_role
SELECT
  table_name,
  grantee,
  privilege_type,
  is_grantable
FROM information_schema.table_privileges
WHERE table_schema = 'public'
  AND grantee IN ('PUBLIC', 'anon', 'authenticated', 'service_role')
ORDER BY table_name, grantee, privilege_type;

-- 11. Column-level privileges for anon, authenticated, service_role
SELECT
  table_name,
  column_name,
  grantee,
  privilege_type,
  is_grantable
FROM information_schema.column_privileges
WHERE table_schema = 'public'
  AND grantee IN ('PUBLIC', 'anon', 'authenticated', 'service_role')
ORDER BY table_name, grantee, column_name, privilege_type;

-- 12. Triggers in public schema
SELECT
  event_object_table AS table_name,
  trigger_name,
  event_manipulation,
  action_timing,
  action_statement
FROM information_schema.triggers
WHERE trigger_schema = 'public'
ORDER BY event_object_table, trigger_name;

-- 13. Functions in public schema (security mode, search_path, signature)
SELECT
  n.nspname AS schema_name,
  p.proname AS function_name,
  pg_get_function_identity_arguments(p.oid) AS arguments,
  pg_get_function_result(p.oid) AS return_type,
  CASE WHEN p.prosecdef THEN 'SECURITY DEFINER' ELSE 'SECURITY INVOKER' END AS security_mode,
  p.proconfig AS function_config
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
ORDER BY p.proname;

-- 14. Custom enums / composite types in public schema
SELECT
  n.nspname AS schema_name,
  t.typname AS type_name,
  array_agg(e.enumlabel ORDER BY e.enumsortorder) AS enum_values
FROM pg_type t
JOIN pg_namespace n ON n.oid = t.typnamespace
JOIN pg_enum e ON e.enumtypid = t.oid
WHERE n.nspname = 'public'
GROUP BY n.nspname, t.typname
ORDER BY t.typname;

-- 15. Views in public schema
SELECT
  table_name AS view_name,
  security_invoker
FROM (
  SELECT
    c.relname AS table_name,
    COALESCE((SELECT option_value FROM pg_options_to_table(c.reloptions) WHERE option_name = 'security_invoker'), 'false') AS security_invoker
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relkind = 'v'
) v
ORDER BY view_name;

-- 16. Foreign keys referencing auth.users (relationship check only, no auth rows read)
SELECT
  c.relname AS referencing_table,
  a.attname AS referencing_column,
  con.conname AS fk_name,
  pg_get_constraintdef(con.oid) AS definition
FROM pg_constraint con
JOIN pg_class c ON c.oid = con.conrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum = ANY(con.conkey)
WHERE con.contype = 'f'
  AND con.confrelid = 'auth.users'::regclass
ORDER BY c.relname, a.attname;

-- 17. Supabase CLI migration history (if schema_migrations exists)
SELECT
  CASE
    WHEN EXISTS (
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'supabase_migrations' AND table_name = 'schema_migrations'
    )
    THEN 'supabase_migrations.schema_migrations EXISTS — run the query below separately'
    ELSE 'supabase_migrations.schema_migrations NOT FOUND (tables may have been applied manually via SQL Editor)'
  END AS migration_history_status;

-- 18. Optional: inspect migration history versions (uncomment only if status above says EXISTS)
-- SELECT version, name FROM supabase_migrations.schema_migrations ORDER BY version;
