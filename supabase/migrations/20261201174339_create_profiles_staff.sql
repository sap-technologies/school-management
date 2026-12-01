/*
# Create profiles and staff tables

1. New Tables
- `profiles`: one row per platform user, linking auth.users to a school and a role.
  - `id` (uuid, primary key, matches auth.users id)
  - `school_id` (uuid, references schools) -- tenant the user belongs to
  - `full_name` (text)
  - `phone` (text)
  - `role` (text, not null, default 'school_admin') --
    school_owner | school_admin | headteacher | bursar | teacher | parent | student
  - `created_at`
- `staff`: staff records for a school (teaching and non-teaching).
  - `id` (uuid), `school_id` (uuid), `user_id` (uuid, nullable link to profiles),
    `full_name`, `staff_no` (text), `department`, `role_title`, `phone`, `email`, `is_teaching` (bool), `created_at`
2. Security
- RLS enabled on both.
- Grants to `authenticated` only (sign-in app).
- profiles: users read/update their own row; school admins can read all profiles in their school.
- staff: tenant-scoped CRUD via school_id membership check on profiles.
*/

CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid REFERENCES schools(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  phone text,
  role text NOT NULL DEFAULT 'school_admin'
    CHECK (role IN ('school_owner','school_admin','headteacher','bursar','teacher','parent','student')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS staff (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  user_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  full_name text NOT NULL,
  staff_no text,
  department text,
  role_title text,
  phone text,
  email text,
  is_teaching boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON staff TO authenticated;

-- profiles policies
DROP POLICY IF EXISTS "read own profile" ON profiles;
CREATE POLICY "read own profile" ON profiles FOR SELECT
TO authenticated USING (auth.uid() = id);

DROP POLICY IF EXISTS "insert own profile" ON profiles;
CREATE POLICY "insert own profile" ON profiles FOR INSERT
TO authenticated WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "update own profile" ON profiles;
CREATE POLICY "update own profile" ON profiles FOR UPDATE
TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "school admins read school profiles" ON profiles;
CREATE POLICY "school admins read school profiles" ON profiles FOR SELECT
TO authenticated USING (
  school_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = auth.uid()
      AND p.school_id = profiles.school_id
      AND p.role IN ('school_owner','school_admin','headteacher')
  )
);

-- staff policies (tenant scoped)
DROP POLICY IF EXISTS "school members read staff" ON staff;
CREATE POLICY "school members read staff" ON staff FOR SELECT
TO authenticated USING (
  EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = auth.uid() AND p.school_id = staff.school_id
  )
);

DROP POLICY IF EXISTS "school admins insert staff" ON staff;
CREATE POLICY "school admins insert staff" ON staff FOR INSERT
TO authenticated WITH CHECK (
  EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = auth.uid()
      AND p.school_id = staff.school_id
      AND p.role IN ('school_owner','school_admin','headteacher')
  )
);

DROP POLICY IF EXISTS "school admins update staff" ON staff;
CREATE POLICY "school admins update staff" ON staff FOR UPDATE
TO authenticated USING (
  EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = auth.uid()
      AND p.school_id = staff.school_id
      AND p.role IN ('school_owner','school_admin','headteacher')
  )
) WITH CHECK (
  EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = auth.uid()
      AND p.school_id = staff.school_id
      AND p.role IN ('school_owner','school_admin','headteacher')
  )
);

DROP POLICY IF EXISTS "school admins delete staff" ON staff;
CREATE POLICY "school admins delete staff" ON staff FOR DELETE
TO authenticated USING (
  EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = auth.uid()
      AND p.school_id = staff.school_id
      AND p.role IN ('school_owner','school_admin','headteacher')
  )
);
