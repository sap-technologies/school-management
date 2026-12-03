/*
# Add missing access rules for schools table

1. Security changes
- The `schools` table had Row Level Security enabled but NO policies, which blocked
  every read and write through the app: new school registration failed, and signed-in
  users could not load their own school profile.
- Adds four separate policies (one per verb):
  - SELECT: any signed-in user who is a member of the school (has a profile row
    pointing at that school) can read it.
  - INSERT: any signed-in user can register a new school (this is the sign-up flow;
    the creator immediately becomes its owner via their profile row).
  - UPDATE: only the school's owner, admin, or headteacher can edit its profile.
  - DELETE: not granted — schools are never deleted through the app.
2. Notes
- Grants already exist for authenticated from the first migration; no grant changes.
- Idempotent: policies are dropped first, then recreated.
*/

DROP POLICY IF EXISTS "members read school" ON schools;
CREATE POLICY "members read school" ON schools
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = auth.uid() AND p.school_id = schools.id
  )
);

DROP POLICY IF EXISTS "authenticated can register school" ON schools;
CREATE POLICY "authenticated can register school" ON schools
FOR INSERT
TO authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "school admins update school" ON schools;
CREATE POLICY "school admins update school" ON schools
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = auth.uid()
      AND p.school_id = schools.id
      AND p.role IN ('school_owner','school_admin','headteacher')
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = auth.uid()
      AND p.school_id = schools.id
      AND p.role IN ('school_owner','school_admin','headteacher')
  )
);
