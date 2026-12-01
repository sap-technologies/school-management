/*
# Create academic structure: classes, students, enrollment

1. New Tables
- `classes`: a class/stream within a school (e.g. "Grade 5 Blue").
  - `id`, `school_id`, `name`, `level` (text), `stream` (text), `capacity` (int), `class_teacher_id` (uuid -> staff), `created_at`
- `students`: student records, tenant scoped.
  - `id`, `school_id`, `admission_no` (text), `first_name`, `last_name`, `gender`,
    `date_of_birth` (date), `class_id` (uuid -> classes), `guardian_name`, `guardian_phone`,
    `guardian_email`, `address`, `photo_url`, `status` (active | transferred | withdrawn), `created_at`
2. Security
- RLS enabled; grants to `authenticated`.
- Tenant scoped: members of a school read their school's rows; admins insert/update/delete.
*/

CREATE TABLE IF NOT EXISTS classes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  name text NOT NULL,
  level text,
  stream text,
  capacity int NOT NULL DEFAULT 40,
  class_teacher_id uuid REFERENCES staff(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  admission_no text,
  first_name text NOT NULL,
  last_name text NOT NULL,
  gender text CHECK (gender IN ('male','female','other')),
  date_of_birth date,
  class_id uuid REFERENCES classes(id) ON DELETE SET NULL,
  guardian_name text,
  guardian_phone text,
  guardian_email text,
  address text,
  photo_url text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','transferred','withdrawn')),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE students ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON classes TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON students TO authenticated;

-- classes policies
DROP POLICY IF EXISTS "members read classes" ON classes;
CREATE POLICY "members read classes" ON classes FOR SELECT
TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.school_id = classes.school_id)
);

DROP POLICY IF EXISTS "admins write classes" ON classes;
CREATE POLICY "admins write classes" ON classes FOR INSERT
TO authenticated WITH CHECK (
  EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = auth.uid() AND p.school_id = classes.school_id
      AND p.role IN ('school_owner','school_admin','headteacher')
  )
);

DROP POLICY IF EXISTS "admins update classes" ON classes;
CREATE POLICY "admins update classes" ON classes FOR UPDATE
TO authenticated USING (
  EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = auth.uid() AND p.school_id = classes.school_id
      AND p.role IN ('school_owner','school_admin','headteacher')
  )
) WITH CHECK (
  EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = auth.uid() AND p.school_id = classes.school_id
      AND p.role IN ('school_owner','school_admin','headteacher')
  )
);

DROP POLICY IF EXISTS "admins delete classes" ON classes;
CREATE POLICY "admins delete classes" ON classes FOR DELETE
TO authenticated USING (
  EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = auth.uid() AND p.school_id = classes.school_id
      AND p.role IN ('school_owner','school_admin','headteacher')
  )
);

-- students policies
DROP POLICY IF EXISTS "members read students" ON students;
CREATE POLICY "members read students" ON students FOR SELECT
TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.school_id = students.school_id)
);

DROP POLICY IF EXISTS "admins write students" ON students;
CREATE POLICY "admins write students" ON students FOR INSERT
TO authenticated WITH CHECK (
  EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = auth.uid() AND p.school_id = students.school_id
      AND p.role IN ('school_owner','school_admin','headteacher','bursar')
  )
);

DROP POLICY IF EXISTS "admins update students" ON students;
CREATE POLICY "admins update students" ON students FOR UPDATE
TO authenticated USING (
  EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = auth.uid() AND p.school_id = students.school_id
      AND p.role IN ('school_owner','school_admin','headteacher','bursar')
  )
) WITH CHECK (
  EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = auth.uid() AND p.school_id = students.school_id
      AND p.role IN ('school_owner','school_admin','headteacher','bursar')
  )
);

DROP POLICY IF EXISTS "admins delete students" ON students;
CREATE POLICY "admins delete students" ON students FOR DELETE
TO authenticated USING (
  EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = auth.uid() AND p.school_id = students.school_id
      AND p.role IN ('school_owner','school_admin')
  )
);
