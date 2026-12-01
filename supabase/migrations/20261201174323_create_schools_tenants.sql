/*
# Create schools table (tenant root)

1. New Tables
- `schools`: each registered school/institution (a tenant). Holds branding,
  country/currency, grading config, and subscription plan.
  - `id` (uuid, primary key)
  - `name` (text, not null)
  - `short_name` (text)
  - `country` (text, not null, default 'UG')
  - `currency` (text, not null, default 'UGX')
  - `grading_scale` (text, not null, default 'letter') -- letter | percentage | gpa
  - `motto` (text)
  - `address` (text)
  - `phone` (text)
  - `email` (text)
  - `logo_url` (text)
  - `plan` (text, not null, default 'trial') -- trial | basic | pro
  - `status` (text, not null, default 'active') -- active | suspended
  - `created_at` (timestamptz)
2. Security
- Enable RLS on `schools`.
- Grant SELECT/INSERT/UPDATE to `authenticated`.
- Policies: a user can read a school only if they are a member (profiles row with that school_id);
  the creator of a school can insert it; only school owners/admins can update it.
  Membership goes through `profiles` created in the next migration.
*/

CREATE TABLE IF NOT EXISTS schools (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  short_name text,
  country text NOT NULL DEFAULT 'UG',
  currency text NOT NULL DEFAULT 'UGX',
  grading_scale text NOT NULL DEFAULT 'letter',
  motto text,
  address text,
  phone text,
  email text,
  logo_url text,
  plan text NOT NULL DEFAULT 'trial',
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE schools ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON schools TO authenticated;
