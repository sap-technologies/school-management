import { useMemo, useState } from 'react';
import { Printer, X } from 'lucide-react';
import { formatMoney } from '../lib/supabase';
import type { Invoice, School, SchoolClass, Student, Term } from '../lib/supabase';
const FEE_CATEGORIES = [
  { value: 'tuition', label: 'Tuition' },
  { value: 'requirements', label: 'Requirements' },
  { value: 'meals', label: 'Meals' },
  { value: 'uniform', label: 'Uniform' },
  { value: 'admission', label: 'Admission' },
  { value: 'exam_fee', label: 'Exam fees' },
  { value: 'tour', label: 'Tours' },
  { value: 'donation', label: 'Donations' },
  { value: 'development', label: 'Development' },
  { value: 'loan', label: 'Loans' },
  { value: 'transport', label: 'Transport' },
  { value: 'visitation', label: 'Visitation' },
  { value: 'other', label: 'Other' },
] as const;

const categoryLabel = (value: string) =>
  FEE_CATEGORIES.find((c) => c.value === value)?.label ?? value.replace('_', ' ');

interface Props {
  open: boolean;
  onClose: () => void;
  school: School | null;
  invoices: Invoice[];
  students: Student[];
  classes: SchoolClass[];
  terms: Term[];
}

export default function FeeReport({ open, onClose, school, invoices, students, classes, terms }: Props) {
  const [classFilter, setClassFilter] = useState('');
  const [termFilter, setTermFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const currency = school?.currency ?? 'USD';

  const studentName = (id: string) => {
    const s = students.find((x) => x.id === id);
    return s ? `${s.first_name} ${s.last_name}` : 'Unknown';
  };
  const className = (id: string | null) => classes.find((c) => c.id === id)?.name ?? '—';

  const filtered = useMemo(
    () =>
      invoices.filter((inv) => {
        if (classFilter) {
          const s = students.find((x) => x.id === inv.student_id);
          if (!s || s.class_id !== classFilter) return false;
        }
        if (termFilter && inv.term_id !== termFilter) return false;
        if (statusFilter && inv.status !== statusFilter) return false;
        return true;
      }),
    [invoices, students, classFilter, termFilter, statusFilter]
  );

  // rows: one per student, columns: per-category billed/collected
  const byStudent = useMemo(() => {
    const map = new Map<string, Map<string, { billed: number; collected: number }>>();
    for (const inv of filtered) {
      if (!map.has(inv.student_id)) map.set(inv.student_id, new Map());
      const catMap = map.get(inv.student_id)!;
      const cat = inv.category ?? 'tuition';
      const cur = catMap.get(cat) ?? { billed: 0, collected: 0 };
      cur.billed += Number(inv.total_amount);
      cur.collected += Number(inv.paid_amount);
      catMap.set(cat, cur);
    }
    return Array.from(map.entries())
      .map(([studentId, catMap]) => {
        const billed = Array.from(catMap.values()).reduce((s, v) => s + v.billed, 0);
        const collected = Array.from(catMap.values()).reduce((s, v) => s + v.collected, 0);
        return { studentId, catMap, billed, collected, balance: billed - collected };
      })
      .sort((a, b) => studentName(a.studentId).localeCompare(studentName(b.studentId)));
  }, [filtered, students]);

  const catTotals = useMemo(() => {
    const totals = new Map<string, { billed: number; collected: number }>();
    for (const inv of filtered) {
      const cat = inv.category ?? 'tuition';
      const cur = totals.get(cat) ?? { billed: 0, collected: 0 };
      cur.billed += Number(inv.total_amount);
      cur.collected += Number(inv.paid_amount);
      totals.set(cat, cur);
    }
    return Array.from(totals.entries()).sort((a, b) => b[1].billed - a[1].billed);
  }, [filtered]);

  if (!open) return null;

  const grandBilled = filtered.reduce((s, i) => s + Number(i.total_amount), 0);
  const grandCollected = filtered.reduce((s, i) => s + Number(i.paid_amount), 0);

  const usedCategories = catTotals.map(([cat]) => cat);

  const exportCsv = () => {
    const header = ['Student', 'Class', ...usedCategories.map(categoryLabel), 'Total billed', 'Collected', 'Balance'];
    const lines = byStudent.map((row) => {
      const cells = [
        studentName(row.studentId),
        className(students.find((x) => x.id === row.studentId)?.class_id ?? null),
        ...usedCategories.map((cat) => {
          const cell = row.catMap.get(cat);
          if (!cell) return '';
          return `${cell.collected}/${cell.billed - cell.collected}`;
        }),
        row.billed,
        row.collected,
        row.balance,
      ];
      return cells.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',');
    });
    const csv = [header.map((h) => `"${h}"`).join(','), ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fee-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm">
      <div className="mx-auto my-6 max-w-6xl">
        <div className="mb-3 flex items-center justify-between print:hidden">
          <h2 className="text-lg font-semibold text-white">Fee report</h2>
          <div className="flex gap-2">
            <button className="btn-secondary" onClick={exportCsv}>
              <Download className="h-4 w-4" /> Export CSV
            </button>
            <button className="btn-secondary" onClick={() => window.print()}>
              <Printer className="h-4 w-4" /> Print / Save PDF
            </button>
            <button className="btn-secondary" onClick={onClose} aria-label="Close report">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="print-area card bg-white p-8 text-slate-900">
          <div className="mb-6 text-center">
            <h1 className="text-xl font-bold">{school?.name ?? 'School'}</h1>
            {school?.motto && <p className="text-xs italic text-slate-500">{school.motto}</p>}
            <p className="mt-1 text-sm font-semibold">Fee Collection Report</p>
            <p className="text-xs text-slate-500">
              Generated {new Date().toLocaleDateString()} · All amounts in {currency}
            </p>
          </div>

          <div className="mb-6 flex flex-wrap gap-3 print:hidden">
            <select className="input w-auto" value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
              <option value="">All classes</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select className="input w-auto" value={termFilter} onChange={(e) => setTermFilter(e.target.value)}>
              <option value="">All terms</option>
              {terms.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            <select className="input w-auto" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All statuses</option>
              <option value="paid">Paid</option>
              <option value="partial">Partial</option>
              <option value="unpaid">Unpaid</option>
            </select>
          </div>

          {byStudent.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">No invoices match the selected filters.</p>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="min-w-full text-xs">
                  <thead>
                    <tr className="border-b-2 border-slate-300">
                      <th className="py-2 pr-3 text-left font-bold">Student</th>
                      <th className="py-2 pr-3 text-left font-bold">Class</th>
                      {usedCategories.map((cat) => (
                        <th key={cat} className="px-2 py-2 text-right font-bold">
                          {categoryLabel(cat)}
                        </th>
                      ))}
                      <th className="px-2 py-2 text-right font-bold">Total billed</th>
                      <th className="px-2 py-2 text-right font-bold">Collected</th>
                      <th className="py-2 text-right font-bold">Balance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {byStudent.map((row) => (
                      <tr key={row.studentId} className="border-b border-slate-200">
                        <td className="py-2 pr-3 font-medium">{studentName(row.studentId)}</td>
                        <td className="py-2 pr-3">{className(students.find((x) => x.id === row.studentId)?.class_id ?? null)}</td>
                        {usedCategories.map((cat) => {
                          const cell = row.catMap.get(cat);
                          if (!cell) {
                            return <td key={cat} className="px-2 py-2 text-right text-slate-300">—</td>;
                          }
                          const bal = cell.billed - cell.collected;
                          return (
                            <td key={cat} className="px-2 py-2 text-right">
                              {bal === 0 ? (
                                <span className="text-slate-500">{formatMoney(cell.collected, currency)} ✓</span>
                              ) : (
                                <span>
                                  {formatMoney(cell.collected, currency)}
                                  <span className="text-red-600"> / {formatMoney(bal, currency)} owed</span>
                                </span>
                              )}
                            </td>
                          );
                        })}
                        <td className="px-2 py-2 text-right font-medium">{formatMoney(row.billed, currency)}</td>
                        <td className="px-2 py-2 text-right font-medium text-emerald-700">
                          {formatMoney(row.collected, currency)}
                        </td>
                        <td className={`py-2 text-right font-bold ${row.balance > 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                          {formatMoney(row.balance, currency)}
                        </td>
                      </tr>
                    ))}
                    <tr className="border-t-2 border-slate-300 font-bold">
                      <td className="py-2 pr-3" colSpan={2}>
                        TOTAL
                      </td>
                      {usedCategories.map((cat) => {
                        const t = catTotals.find(([c]) => c === cat)?.[1];
                        return (
                          <td key={cat} className="px-2 py-2 text-right">
                            {t ? formatMoney(t.billed, currency) : '—'}
                          </td>
                        );
                      })}
                      <td className="px-2 py-2 text-right">{formatMoney(grandBilled, currency)}</td>
                      <td className="px-2 py-2 text-right text-emerald-700">{formatMoney(grandCollected, currency)}</td>
                      <td className="py-2 text-right text-red-700">{formatMoney(grandBilled - grandCollected, currency)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="mt-8">
                <h2 className="mb-2 text-sm font-bold">Summary by fee type</h2>
                <table className="min-w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-300">
                      <th className="py-1.5 text-left font-bold">Fee type</th>
                      <th className="py-1.5 text-right font-bold">Billed</th>
                      <th className="py-1.5 text-right font-bold">Collected</th>
                      <th className="py-1.5 text-right font-bold">Outstanding</th>
                      <th className="py-1.5 text-right font-bold">% collected</th>
                    </tr>
                  </thead>
                  <tbody>
                    {catTotals.map(([cat, t]) => (
                      <tr key={cat} className="border-b border-slate-200">
                        <td className="py-1.5">{categoryLabel(cat)}</td>
                        <td className="py-1.5 text-right">{formatMoney(t.billed, currency)}</td>
                        <td className="py-1.5 text-right text-emerald-700">{formatMoney(t.collected, currency)}</td>
                        <td className="py-1.5 text-right text-red-700">{formatMoney(t.billed - t.collected, currency)}</td>
                        <td className="py-1.5 text-right">
                          {t.billed > 0 ? `${Math.round((t.collected / t.billed) * 100)}%` : '—'}
                        </td>
                      </tr>
                    ))}
                    <tr className="border-t-2 border-slate-300 font-bold">
                      <td className="py-1.5">All fees</td>
                      <td className="py-1.5 text-right">{formatMoney(grandBilled, currency)}</td>
                      <td className="py-1.5 text-right text-emerald-700">{formatMoney(grandCollected, currency)}</td>
                      <td className="py-1.5 text-right text-red-700">{formatMoney(grandBilled - grandCollected, currency)}</td>
                      <td className="py-1.5 text-right">
                        {grandBilled > 0 ? `${Math.round((grandCollected / grandBilled) * 100)}%` : '—'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="mt-10 flex justify-between text-xs text-slate-500">
                <span>Prepared by: ______________________</span>
                <span>Signature: ______________________</span>
                <span>Date: ______________________</span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
