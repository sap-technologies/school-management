/*
# Create announcements table

1. New Tables
- `announcements`: school news and notices shown to all members of a school.
  - `id` (uuid, primary key)
  - `school_id` (uuid, references schools) -- tenant scope
  - `title` (text, not null)
  - `body` (text, not null)
  - `pinned` (boolean, default false) -- pinned notices appear first
  - `created_by` (uuid, references profiles) -- who posted it
  - `created_at` (timestamptz)
2. Security
- RLS enabled.
- Grant SELECT, INSERT, DELETE to `authenticated` only.
- Members of a school read its announcements; admins/headteachers post and delete them.
- No UPDATE policy needed (posts are not edited; delete and repost).
*/

CREATE TABLE IF NOT EXISTS announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text NOT NULL,
  pinned boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE announcements ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, DELETE ON announcements TO authenticated;

DROP POLICY IF EXISTS "members read announcements" ON announcements;
CREATE POLICY "members read announcements" ON announcements
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = auth.uid() AND p.school_id = announcements.school_id
  )
);

DROP POLICY IF EXISTS "admins post announcements" ON announcements;
CREATE POLICY "admins post announcements" ON announcements
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = created_by AND EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = auth.uid()
      AND p.school_id = announcements.school_id
      AND p.role IN ('school_owner','school_admin','headteacher')
  )
);

DROP POLICY IF EXISTS "admins delete announcements" ON announcements;
CREATE POLICY "admins delete announcements" ON announcements
FOR DELETE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = auth.uid()
      AND p.school_id = announcements.school_id
      AND p.role IN ('school_owner','school_admin','headteacher')
  )
);
