/*
# Fix infinite recursion in profiles RLS policies

1. Problem
- The "school admins read school profiles" policy on `profiles` queried `profiles`
  inside its own USING clause. Postgres detects this as infinite recursion and
  every authenticated query touching profiles (or any tenant-scoped table whose
  policies check membership via profiles) fails with error 42P17.

2. Security changes
- Adds two SECURITY DEFINER helper functions that bypass RLS to answer membership
  questions safely:
  - `is_school_member(school_id uuid)` — true if the current user has a profile
    row belonging to that school.
  - `is_school_admin(school_id uuid)` — true if the current user's profile row
    for that school has an admin-level role (owner, admin, headteacher).
- Rewrites all four `profiles` policies to use these helpers instead of
  self-referencing subqueries. The functions are stable and set a fixed
  search_path; EXECUTE is revoked from PUBLIC/anon and granted to authenticated.
- Other tables' policies keep their EXISTS-on-profiles checks; they now evaluate
  without recursion because profiles' own policies no longer reference profiles.
*/

CREATE OR REPLACE FUNCTION public.is_school_member(sid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = auth.uid() AND p.school_id = sid
  );
$$;

CREATE OR REPLACE FUNCTION public.is_school_admin(sid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = auth.uid()
      AND p.school_id = sid
      AND p.role IN ('school_owner','school_admin','headteacher')
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_school_member(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_school_admin(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_school_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_school_admin(uuid) TO authenticated;

DROP POLICY IF EXISTS "read own profile" ON profiles;
CREATE POLICY "read own profile" ON profiles
FOR SELECT
TO authenticated
USING (auth.uid() = id);

DROP POLICY IF EXISTS "school admins read school profiles" ON profiles;
CREATE POLICY "school admins read school profiles" ON profiles
FOR SELECT
TO authenticated
USING (
  school_id IS NOT NULL AND public.is_school_admin(school_id)
);

DROP POLICY IF EXISTS "insert own profile" ON profiles;
CREATE POLICY "insert own profile" ON profiles
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "update own profile" ON profiles;
CREATE POLICY "update own profile" ON profiles
FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);
