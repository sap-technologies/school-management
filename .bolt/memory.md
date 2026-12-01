# Project memory

## Product intent & audience

- **Saptech**: multi-tenant school management platform (MVP)
- Each school is a tenant with isolated data; school registers with country and currency
- Core modules: auth, dashboard, students, classes & subjects, attendance, exams & marks, fees, settings

## Brand personality & voice

- Professional, education-focused, trustworthy
- Clear, feature-oriented language; honest about stack constraints

## Visual design & UX direction

- Tailwind CSS + Lucide React icons
- Dark/light mode toggle with persisted preference
- Dashboard with stat cards (active students, classes, attendance rate, fee collection progress)
- Students table with search, class filters, guardian details, admission numbers
- Attendance register per class with Present/Absent/Late/Excused + "All present" shortcut
- Exams: score entry with automatic percentages and letter grades
- Fees: invoices per student, partial payments (cash, bank, mobile money, card), billed/collected/outstanding totals

## Decisions, constraints & rationale

- Stack: Vite + React + TypeScript + PostgreSQL via Supabase (environment runs Vite, not Next.js; architecture is portable to Next.js later)
- Multi-tenant isolation enforced at database level, not just UI-level — cross-tenant access blocked even with direct DB access
- `@/` path alias maps to `src/`; avoid deep relative imports
- No extra UI theme or icon packages; Lucide React only

## Open questions & assumptions

- No live demo data confirmed beyond sign-up flow (register, add class, add students, take attendance)
- Payment integrations (cash, bank, mobile money, card) are recorded, not necessarily processed live
- Migration path to Next.js noted but not yet executed