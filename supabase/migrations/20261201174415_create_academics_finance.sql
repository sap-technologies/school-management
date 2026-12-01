/*
# Create attendance, exams (marks), and fees tables

1. New Tables
- `academic_terms`: terms per school. `id`, `school_id`, `name`, `start_date`, `end_date`, `is_current`, `created_at`
- `subjects`: subjects per school. `id`, `school_id`, `name`, `code`, `created_at`
- `attendance`: daily student attendance. `id`, `school_id`, `student_id`, `class_id`, `date` (date),
  `status` (present | absent | late | excused), `recorded_by` (uuid -> profiles), `created_at`
  Unique on (student_id, date) so a student has one record per day.
- `exams`: exam definitions. `id`, `school_id`, `name`, `term_id`, `class_id`, `subject_id`, `max_marks`, `date`, `created_at`
- `marks`: student marks per exam. `id`, `school_id`, `exam_id`, `student_id`, `score`, `created_at`
  Unique on (exam_id, student_id).
- `fee_structures`: fee items per class per term. `id`, `school_id`, `class_id`, `term_id`, `title`, `amount`, `created_at`
- `invoices`: fee invoice per student per term. `id`, `school_id`, `student_id`, `term_id`,
  `total_amount`, `paid_amount`, `status` (unpaid | partial | paid), `created_at`
- `payments`: payments against invoices. `id`, `school_id`, `invoice_id`, `student_id`, `amount`,
  `method` (cash | bank | mobile_money | card), `reference`, `recorded_by`, `paid_at`, `created_at`
2. Security
- RLS enabled; grants to `authenticated`.
- Tenant scoped via school_id membership on profiles; teachers can record attendance/marks,
  bursars handle finance tables.
*/

CREATE TABLE IF NOT EXISTS academic_terms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  name text NOT NULL,
  start_date date,
  end_date date,
  is_current boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  name text NOT NULL,
  code text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  class_id uuid REFERENCES classes(id) ON DELETE SET NULL,
  date date NOT NULL DEFAULT CURRENT_DATE,
  status text NOT NULL DEFAULT 'present' CHECK (status IN ('present','absent','late','excused')),
  recorded_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, date)
);

CREATE TABLE IF NOT EXISTS exams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  name text NOT NULL,
  term_id uuid REFERENCES academic_terms(id) ON DELETE SET NULL,
  class_id uuid REFERENCES classes(id) ON DELETE CASCADE,
  subject_id uuid REFERENCES subjects(id) ON DELETE CASCADE,
  max_marks numeric(6,2) NOT NULL DEFAULT 100,
  exam_date date,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS marks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  exam_id uuid NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  score numeric(6,2),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (exam_id, student_id)
);

CREATE TABLE IF NOT EXISTS fee_structures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  class_id uuid REFERENCES classes(id) ON DELETE CASCADE,
  term_id uuid REFERENCES academic_terms(id) ON DELETE CASCADE,
  title text NOT NULL,
  amount numeric(12,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  term_id uuid REFERENCES academic_terms(id) ON DELETE SET NULL,
  total_amount numeric(12,2) NOT NULL DEFAULT 0,
  paid_amount numeric(12,2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'unpaid' CHECK (status IN ('unpaid','partial','paid')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  invoice_id uuid REFERENCES invoices(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  amount numeric(12,2) NOT NULL DEFAULT 0,
  method text NOT NULL DEFAULT 'cash' CHECK (method IN ('cash','bank','mobile_money','card')),
  reference text,
  recorded_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  paid_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE academic_terms ENABLE ROW LEVEL SECURITY;
ALTER TABLE subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE marks ENABLE ROW LEVEL SECURITY;
ALTER TABLE fee_structures ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON academic_terms TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON subjects TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON attendance TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON exams TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON marks TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON fee_structures TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON invoices TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON payments TO authenticated;

-- Shared tenant membership predicate used by all policies below.
-- Members read; admins (+teacher for attendance/marks, bursar for finance) write.

-- academic_terms / subjects: same shape as classes
DROP POLICY IF EXISTS "members read terms" ON academic_terms;
CREATE POLICY "members read terms" ON academic_terms FOR SELECT
TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.school_id = academic_terms.school_id)
);
DROP POLICY IF EXISTS "admins write terms" ON academic_terms;
CREATE POLICY "admins write terms" ON academic_terms FOR INSERT
TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.school_id = academic_terms.school_id
    AND p.role IN ('school_owner','school_admin','headteacher')));
DROP POLICY IF EXISTS "admins update terms" ON academic_terms;
CREATE POLICY "admins update terms" ON academic_terms FOR UPDATE
TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.school_id = academic_terms.school_id
    AND p.role IN ('school_owner','school_admin','headteacher')));
DROP POLICY IF EXISTS "admins delete terms" ON academic_terms;
CREATE POLICY "admins delete terms" ON academic_terms FOR DELETE
TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.school_id = academic_terms.school_id
    AND p.role IN ('school_owner','school_admin','headteacher')));

DROP POLICY IF EXISTS "members read subjects" ON subjects;
CREATE POLICY "members read subjects" ON subjects FOR SELECT
TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.school_id = subjects.school_id)
);
DROP POLICY IF EXISTS "admins write subjects" ON subjects;
CREATE POLICY "admins write subjects" ON subjects FOR INSERT
TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.school_id = subjects.school_id
    AND p.role IN ('school_owner','school_admin','headteacher')));
DROP POLICY IF EXISTS "admins update subjects" ON subjects;
CREATE POLICY "admins update subjects" ON subjects FOR UPDATE
TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.school_id = subjects.school_id
    AND p.role IN ('school_owner','school_admin','headteacher')));
DROP POLICY IF EXISTS "admins delete subjects" ON subjects;
CREATE POLICY "admins delete subjects" ON subjects FOR DELETE
TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.school_id = subjects.school_id
    AND p.role IN ('school_owner','school_admin','headteacher')));

-- attendance: teachers + admins write, members read
DROP POLICY IF EXISTS "members read attendance" ON attendance;
CREATE POLICY "members read attendance" ON attendance FOR SELECT
TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.school_id = attendance.school_id)
);
DROP POLICY IF EXISTS "staff write attendance" ON attendance;
CREATE POLICY "staff write attendance" ON attendance FOR INSERT
TO authenticated WITH CHECK (
  auth.uid() = recorded_by AND EXISTS (
    SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.school_id = attendance.school_id
    AND p.role IN ('school_owner','school_admin','headteacher','teacher')));
DROP POLICY IF EXISTS "staff update attendance" ON attendance;
CREATE POLICY "staff update attendance" ON attendance FOR UPDATE
TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.school_id = attendance.school_id
    AND p.role IN ('school_owner','school_admin','headteacher','teacher')));
DROP POLICY IF EXISTS "admins delete attendance" ON attendance;
CREATE POLICY "admins delete attendance" ON attendance FOR DELETE
TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.school_id = attendance.school_id
    AND p.role IN ('school_owner','school_admin')));

-- exams: admins + teachers write, members read
DROP POLICY IF EXISTS "members read exams" ON exams;
CREATE POLICY "members read exams" ON exams FOR SELECT
TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.school_id = exams.school_id)
);
DROP POLICY IF EXISTS "staff write exams" ON exams;
CREATE POLICY "staff write exams" ON exams FOR INSERT
TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.school_id = exams.school_id
    AND p.role IN ('school_owner','school_admin','headteacher','teacher')));
DROP POLICY IF EXISTS "staff update exams" ON exams;
CREATE POLICY "staff update exams" ON exams FOR UPDATE
TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.school_id = exams.school_id
    AND p.role IN ('school_owner','school_admin','headteacher','teacher')));
DROP POLICY IF EXISTS "admins delete exams" ON exams;
CREATE POLICY "admins delete exams" ON exams FOR DELETE
TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.school_id = exams.school_id
    AND p.role IN ('school_owner','school_admin')));

-- marks: teachers + admins write, members read
DROP POLICY IF EXISTS "members read marks" ON marks;
CREATE POLICY "members read marks" ON marks FOR SELECT
TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.school_id = marks.school_id)
);
DROP POLICY IF EXISTS "staff write marks" ON marks;
CREATE POLICY "staff write marks" ON marks FOR INSERT
TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.school_id = marks.school_id
    AND p.role IN ('school_owner','school_admin','headteacher','teacher')));
DROP POLICY IF EXISTS "staff update marks" ON marks;
CREATE POLICY "staff update marks" ON marks FOR UPDATE
TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.school_id = marks.school_id
    AND p.role IN ('school_owner','school_admin','headteacher','teacher')));
DROP POLICY IF EXISTS "admins delete marks" ON marks;
CREATE POLICY "admins delete marks" ON marks FOR DELETE
TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.school_id = marks.school_id
    AND p.role IN ('school_owner','school_admin')));

-- finance: bursar/admin write, members read
DROP POLICY IF EXISTS "members read fee_structures" ON fee_structures;
CREATE POLICY "members read fee_structures" ON fee_structures FOR SELECT
TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.school_id = fee_structures.school_id)
);
DROP POLICY IF EXISTS "finance write fee_structures" ON fee_structures;
CREATE POLICY "finance write fee_structures" ON fee_structures FOR INSERT
TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.school_id = fee_structures.school_id
    AND p.role IN ('school_owner','school_admin','bursar')));
DROP POLICY IF EXISTS "finance update fee_structures" ON fee_structures;
CREATE POLICY "finance update fee_structures" ON fee_structures FOR UPDATE
TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.school_id = fee_structures.school_id
    AND p.role IN ('school_owner','school_admin','bursar')));
DROP POLICY IF EXISTS "finance delete fee_structures" ON fee_structures;
CREATE POLICY "finance delete fee_structures" ON fee_structures FOR DELETE
TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.school_id = fee_structures.school_id
    AND p.role IN ('school_owner','school_admin','bursar')));

DROP POLICY IF EXISTS "members read invoices" ON invoices;
CREATE POLICY "members read invoices" ON invoices FOR SELECT
TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.school_id = invoices.school_id)
);
DROP POLICY IF EXISTS "finance write invoices" ON invoices;
CREATE POLICY "finance write invoices" ON invoices FOR INSERT
TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.school_id = invoices.school_id
    AND p.role IN ('school_owner','school_admin','bursar')));
DROP POLICY IF EXISTS "finance update invoices" ON invoices;
CREATE POLICY "finance update invoices" ON invoices FOR UPDATE
TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.school_id = invoices.school_id
    AND p.role IN ('school_owner','school_admin','bursar')));
DROP POLICY IF EXISTS "finance delete invoices" ON invoices;
CREATE POLICY "finance delete invoices" ON invoices FOR DELETE
TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.school_id = invoices.school_id
    AND p.role IN ('school_owner','school_admin')));

DROP POLICY IF EXISTS "members read payments" ON payments;
CREATE POLICY "members read payments" ON payments FOR SELECT
TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.school_id = payments.school_id)
);
DROP POLICY IF EXISTS "finance write payments" ON payments;
CREATE POLICY "finance write payments" ON payments FOR INSERT
TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.school_id = payments.school_id
    AND p.role IN ('school_owner','school_admin','bursar')));
DROP POLICY IF EXISTS "finance update payments" ON payments;
CREATE POLICY "finance update payments" ON payments FOR UPDATE
TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.school_id = payments.school_id
    AND p.role IN ('school_owner','school_admin','bursar')));
DROP POLICY IF EXISTS "finance delete payments" ON payments;
CREATE POLICY "finance delete payments" ON payments FOR DELETE
TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.school_id = payments.school_id
    AND p.role IN ('school_owner','school_admin')));
