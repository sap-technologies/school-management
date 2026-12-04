/*
# Add fee categories to fee structures and invoices

1. Modified tables
- `fee_structures`: new column `category` (text, not null, default 'tuition').
- `invoices`: new column `category` (text, not null, default 'tuition').
2. Purpose
- Lets a school categorize every fee item and invoice: tuition, requirements,
  meals, uniform, admission, exam_fee, tour, donation, development, transport,
  visitation, loan, other.
- Loans (borrowed money) show up in the per-category breakdown so schools can
  see how much has been borrowed separately from earned fees.
3. Security
- No policy changes; columns inherit existing tenant-scoped RLS.
4. Notes
- Column-restricted grants: authenticated already has table-level INSERT/UPDATE
  on both tables, which covers new columns.
- Idempotent: guarded with IF NOT EXISTS.
*/

ALTER TABLE fee_structures ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'tuition';
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'tuition';
