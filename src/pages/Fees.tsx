import { useEffect, useState } from 'react';
import { Plus, Wallet, Trash2, ListChecks, FileText } from 'lucide-react';
import { supabase, formatMoney } from '../lib/supabase';
import type { FeeStructure, Invoice, Payment, SchoolClass, Student, Term } from '../lib/supabase';

const FEE_CATEGORIES = [
  { value: 'tuition', label: 'Tuition / School fees' },
  { value: 'requirements', label: 'School requirements' },
  { value: 'meals', label: 'Meals (lunch, breakfast)' },
  { value: 'uniform', label: 'Uniform' },
  { value: 'admission', label: 'Admission' },
  { value: 'exam_fee', label: 'Exam fees' },
  { value: 'tour', label: 'Tours / Trips' },
  { value: 'donation', label: 'Donations' },
  { value: 'development', label: 'Development fees' },
  { value: 'loan', label: 'Borrowed loans' },
  { value: 'transport', label: 'Transport fees' },
  { value: 'visitation', label: 'Visitation fees' },
  { value: 'other', label: 'Other' },
] as const;

type FeeCategory = (typeof FEE_CATEGORIES)[number]['value'];

const categoryLabel = (value: string) =>
  FEE_CATEGORIES.find((c) => c.value === value)?.label ?? value.replace('_', ' ');
import { useAuth } from '../lib/auth';
import { PageHeader, Spinner, ErrorNote, EmptyState, Modal, Field, StatusBadge } from '../components/ui';
import FeeReport from '../components/FeeReport';

export default function Fees() {
  const { school, profile } = useAuth();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [feeItems, setFeeItems] = useState<FeeStructure[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [terms, setTerms] = useState<Term[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [invoiceModal, setInvoiceModal] = useState(false);
  const [payModal, setPayModal] = useState<Invoice | null>(null);
  const [feeModal, setFeeModal] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [feeForm, setFeeForm] = useState({ title: '', amount: '', category: 'tuition', class_id: '', term_id: '' });
  const [invoiceForm, setInvoiceForm] = useState({
    student_id: '',
    fee_item: '',
    total_amount: '',
    term_id: '',
    category: 'tuition' as FeeCategory,
  });
  const [payForm, setPayForm] = useState({ amount: '', method: 'cash' as Payment['method'], reference: '' });

  const canManage =
    profile?.role === 'school_owner' || profile?.role === 'school_admin' || profile?.role === 'bursar';

  const load = async () => {
    if (!school) return;
    setLoading(true);
    setError(null);
    const [i, p, s, f, c, t] = await Promise.all([
      supabase.from('invoices').select('*').order('created_at', { ascending: false }),
      supabase.from('payments').select('*').order('paid_at', { ascending: false }),
      supabase.from('students').select('*').order('first_name'),
      supabase.from('fee_structures').select('*').order('title'),
      supabase.from('classes').select('*').order('name'),
      supabase.from('academic_terms').select('*').order('start_date', { ascending: true, nullsFirst: false }),
    ]);
    if (i.error) setError(i.error.message);
    if (p.error) setError(p.error.message);
    if (s.error) setError(s.error.message);
    if (f.error) setError(f.error.message);
    if (c.error) setError(c.error.message);
    if (t.error) setError(t.error.message);
    setInvoices(i.data ?? []);
    setPayments(p.data ?? []);
    setStudents(s.data ?? []);
    setFeeItems(f.data ?? []);
    setClasses(c.data ?? []);
    setTerms(t.data ?? []);
    setLoading(false);
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [school?.id]);

  const studentName = (id: string) => {
    const s = students.find((x) => x.id === id);
    return s ? `${s.first_name} ${s.last_name}` : 'Unknown student';
  };

  const createInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!school) return;
    setSaving(true);
    const amount = invoiceForm.fee_item
      ? Number(feeItems.find((f) => f.id === invoiceForm.fee_item)?.amount ?? 0)
      : Number(invoiceForm.total_amount) || 0;
    const category = invoiceForm.fee_item
      ? feeItems.find((f) => f.id === invoiceForm.fee_item)?.category ?? 'tuition'
      : invoiceForm.category;
    const { error: err } = await supabase.from('invoices').insert({
      school_id: school.id,
      student_id: invoiceForm.student_id,
      term_id: invoiceForm.term_id || null,
      total_amount: amount,
      paid_amount: 0,
      status: 'unpaid',
      category,
    });
    setSaving(false);
    if (err) {
      setError(err.message);
      return;
    }
    setInvoiceModal(false);
    setInvoiceForm({ student_id: '', fee_item: '', total_amount: '', term_id: '', category: 'tuition' });
    void load();
  };

  const saveFeeItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!school) return;
    setSaving(true);
    const { error: err } = await supabase.from('fee_structures').insert({
      school_id: school.id,
      title: feeForm.title,
      amount: Number(feeForm.amount) || 0,
      category: feeForm.category,
      class_id: feeForm.class_id || null,
      term_id: feeForm.term_id || null,
    });
    setSaving(false);
    if (err) {
      setError(err.message);
      return;
    }
    setFeeModal(false);
    setFeeForm({ title: '', amount: '', category: 'tuition', class_id: '', term_id: '' });
    void load();
  };

  const removeFeeItem = async (f: FeeStructure) => {
    if (!confirm(`Delete fee item "${f.title}"?`)) return;
    const { error: err } = await supabase.from('fee_structures').delete().eq('id', f.id);
    if (err) setError(err.message);
    void load();
  };

  const openPay = (inv: Invoice) => {
    setPayModal(inv);
    setPayForm({ amount: String(Math.max(Number(inv.total_amount) - Number(inv.paid_amount), 0)), method: 'cash', reference: '' });
  };

  const savePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!school || !profile || !payModal) return;
    setSaving(true);
    const amount = Number(payForm.amount);
    const { error: payErr } = await supabase.from('payments').insert({
      school_id: school.id,
      invoice_id: payModal.id,
      student_id: payModal.student_id,
      amount,
      method: payForm.method,
      reference: payForm.reference || null,
      recorded_by: profile.id,
      paid_at: new Date().toISOString(),
    });
    if (payErr) {
      setSaving(false);
      setError(payErr.message);
      return;
    }
    const newPaid = Number(payModal.paid_amount) + amount;
    const newStatus = newPaid >= Number(payModal.total_amount) ? 'paid' : newPaid > 0 ? 'partial' : 'unpaid';
    const { error: invErr } = await supabase
      .from('invoices')
      .update({ paid_amount: newPaid, status: newStatus })
      .eq('id', payModal.id);
    setSaving(false);
    if (invErr) {
      setError(invErr.message);
      return;
    }
    setPayModal(null);
    void load();
  };

  const removeInvoice = async (inv: Invoice) => {
    if (!confirm(`Delete invoice for ${studentName(inv.student_id)}? Its payment records will also be removed.`)) return;
    const { error: err } = await supabase.from('invoices').delete().eq('id', inv.id);
    if (err) setError(err.message);
    void load();
  };

  const currency = school?.currency ?? 'USD';
  const totals = {
    billed: invoices.reduce((sum, i) => sum + Number(i.total_amount), 0),
    collected: invoices.reduce((sum, i) => sum + Number(i.paid_amount), 0),
  };
  const outstanding = totals.billed - totals.collected;

  const byCategory = FEE_CATEGORIES.map(({ value, label }) => {
    const rows = invoices.filter((i) => i.category === value);
    if (rows.length === 0) return null;
    return {
      label,
      billed: rows.reduce((sum, i) => sum + Number(i.total_amount), 0),
      collected: rows.reduce((sum, i) => sum + Number(i.paid_amount), 0),
      count: rows.length,
    };
  }).filter((x): x is NonNullable<typeof x> => x !== null);

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Spinner className="h-8 w-8 text-primary-600" />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Fees"
        subtitle="Invoices and payments for school fees."
        action={
          canManage ? (
            <div className="flex gap-2">
              <button className="btn-secondary" onClick={() => setFeeModal(true)}>
                <ListChecks className="h-4 w-4" /> Fee items
              </button>
              <button className="btn-secondary" onClick={() => setReportOpen(true)}>
                <FileText className="h-4 w-4" /> Fee report
              </button>
              <button className="btn-primary" onClick={() => setInvoiceModal(true)}>
                <Plus className="h-4 w-4" /> New invoice
              </button>
            </div>
          ) : undefined
        }
      />

      {error && <div className="mb-4"><ErrorNote message={error} /></div>}

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="card p-5">
          <p className="text-sm text-slate-500 dark:text-slate-400">Total billed</p>
          <p className="mt-1 text-xl font-bold text-slate-900 dark:text-white">{formatMoney(totals.billed, currency)}</p>
        </div>
        <div className="card p-5">
          <p className="text-sm text-slate-500 dark:text-slate-400">Collected</p>
          <p className="mt-1 text-xl font-bold text-emerald-600 dark:text-emerald-400">
            {formatMoney(totals.collected, currency)}
          </p>
        </div>
        <div className="card p-5">
          <p className="text-sm text-slate-500 dark:text-slate-400">Outstanding</p>
          <p className="mt-1 text-xl font-bold text-red-600 dark:text-red-400">{formatMoney(outstanding, currency)}</p>
        </div>
      </div>

      {byCategory.length > 0 && (
        <div className="card mb-6 p-5">
          <h3 className="font-semibold text-slate-900 dark:text-white">By fee type</h3>
          <div className="mt-3 overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700">
                  <th className="py-2 text-left font-semibold text-slate-600 dark:text-slate-300">Fee type</th>
                  <th className="py-2 text-right font-semibold text-slate-600 dark:text-slate-300">Invoices</th>
                  <th className="py-2 text-right font-semibold text-slate-600 dark:text-slate-300">Billed</th>
                  <th className="py-2 text-right font-semibold text-slate-600 dark:text-slate-300">Collected</th>
                  <th className="py-2 text-right font-semibold text-slate-600 dark:text-slate-300">Outstanding</th>
                </tr>
              </thead>
              <tbody>
                {byCategory.map((row) => (
                  <tr key={row.label} className="border-b border-slate-100 dark:border-slate-800">
                    <td className="py-2 text-slate-800 dark:text-slate-200">{row.label}</td>
                    <td className="py-2 text-right text-slate-500 dark:text-slate-400">{row.count}</td>
                    <td className="py-2 text-right text-slate-800 dark:text-slate-200">{formatMoney(row.billed, currency)}</td>
                    <td className="py-2 text-right text-emerald-600 dark:text-emerald-400">{formatMoney(row.collected, currency)}</td>
                    <td className="py-2 text-right text-red-600 dark:text-red-400">{formatMoney(row.billed - row.collected, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {invoices.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<Wallet className="h-12 w-12" />}
            title="No invoices yet"
            hint="Create a fee invoice for a student, then record payments against it."
          />
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800/60">
                <tr>
                  <th className="table-head">Student</th>
                  <th className="table-head">Fee type</th>
                  <th className="table-head">Total</th>
                  <th className="table-head">Paid</th>
                  <th className="table-head">Balance</th>
                  <th className="table-head">Status</th>
                  {canManage && <th className="table-head text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {invoices.map((inv) => {
                  const balance = Number(inv.total_amount) - Number(inv.paid_amount);
                  return (
                    <tr key={inv.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="table-cell font-medium text-slate-900 dark:text-white">
                        {studentName(inv.student_id)}
                      </td>
                      <td className="table-cell">
                        <span className="badge bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {categoryLabel(inv.category)}
                        </span>
                      </td>
                      <td className="table-cell">{formatMoney(Number(inv.total_amount), currency)}</td>
                      <td className="table-cell">{formatMoney(Number(inv.paid_amount), currency)}</td>
                      <td className="table-cell font-medium">{formatMoney(balance, currency)}</td>
                      <td className="table-cell">
                        <StatusBadge status={inv.status} />
                      </td>
                      {canManage && (
                        <td className="table-cell text-right">
                          <div className="flex justify-end gap-1">
                            <button className="btn-secondary px-3 py-1.5 text-xs" onClick={() => openPay(inv)}>
                              Record payment
                            </button>
                            <button
                              onClick={() => void removeInvoice(inv)}
                              className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950"
                              aria-label="Delete invoice"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {payments.length > 0 && (
        <div className="mt-8">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Recent payments
          </h2>
          <div className="card divide-y divide-slate-100 dark:divide-slate-800">
            {payments.slice(0, 10).map((p) => (
              <div key={p.id} className="flex items-center justify-between px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-white">{studentName(p.student_id)}</p>
                  <p className="text-xs text-slate-400">
                    {new Date(p.paid_at).toLocaleDateString()} · {p.method.replace('_', ' ')}
                    {p.reference ? ` · ${p.reference}` : ''}
                  </p>
                </div>
                <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                  +{formatMoney(Number(p.amount), currency)}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      <Modal open={invoiceModal} title="New invoice" onClose={() => setInvoiceModal(false)}>
        <form onSubmit={createInvoice} className="space-y-4">
          <Field label="Student">
            <select
              className="input"
              value={invoiceForm.student_id}
              onChange={(e) => setInvoiceForm({ ...invoiceForm, student_id: e.target.value })}
              required
            >
              <option value="">Select student...</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.first_name} {s.last_name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Fee item (optional)">
            <select
              className="input"
              value={invoiceForm.fee_item}
              onChange={(e) => setInvoiceForm({ ...invoiceForm, fee_item: e.target.value })}
            >
              <option value="">Custom amount</option>
              {feeItems.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.title} — {formatMoney(Number(f.amount), currency)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Fee type">
            <select
              className="input"
              value={invoiceForm.fee_item ? '' : invoiceForm.category}
              onChange={(e) => setInvoiceForm({ ...invoiceForm, category: e.target.value as FeeCategory })}
              disabled={invoiceForm.fee_item !== ''}
            >
              {FEE_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label={`Amount (${currency})`}>
            <input
              type="number"
              min={0}
              step="0.01"
              className="input"
              value={invoiceForm.fee_item ? String(feeItems.find((f) => f.id === invoiceForm.fee_item)?.amount ?? '') : invoiceForm.total_amount}
              onChange={(e) => setInvoiceForm({ ...invoiceForm, total_amount: e.target.value })}
              disabled={invoiceForm.fee_item !== ''}
              required
            />
          </Field>
          <Field label="Term (optional)">
            <select
              className="input"
              value={invoiceForm.term_id}
              onChange={(e) => setInvoiceForm({ ...invoiceForm, term_id: e.target.value })}
            >
              <option value="">None</option>
              {terms.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </Field>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" className="btn-secondary" onClick={() => setInvoiceModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Creating...' : 'Create invoice'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={feeModal} title="Fee items" onClose={() => setFeeModal(false)}>
        <div className="space-y-4">
          {feeItems.length > 0 && (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {feeItems.map((f) => (
                <div key={f.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-white">{f.title}</p>
                    <p className="text-xs text-slate-400">
                      {categoryLabel(f.category)}
                      {' · '}
                      {f.class_id ? classes.find((c) => c.id === f.class_id)?.name ?? '—' : 'All classes'}
                      {f.term_id ? ` · ${terms.find((t) => t.id === f.term_id)?.name ?? ''}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      {formatMoney(Number(f.amount), currency)}
                    </span>
                    <button
                      onClick={() => void removeFeeItem(f)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950"
                      aria-label="Delete fee item"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <form onSubmit={saveFeeItem} className="space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Add a fee item</p>
            <Field label="Title">
              <input
                className="input"
                value={feeForm.title}
                onChange={(e) => setFeeForm({ ...feeForm, title: e.target.value })}
                placeholder="e.g. Term 2 Lunch, Sports Uniform"
                required
              />
            </Field>
            <Field label="Fee type">
              <select
                className="input"
                value={feeForm.category}
                onChange={(e) => setFeeForm({ ...feeForm, category: e.target.value })}
              >
                {FEE_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={`Amount (${currency})`}>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  className="input"
                  value={feeForm.amount}
                  onChange={(e) => setFeeForm({ ...feeForm, amount: e.target.value })}
                  required
                />
              </Field>
              <Field label="Class (optional)">
                <select
                  className="input"
                  value={feeForm.class_id}
                  onChange={(e) => setFeeForm({ ...feeForm, class_id: e.target.value })}
                >
                  <option value="">All classes</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Term (optional)">
              <select
                className="input"
                value={feeForm.term_id}
                onChange={(e) => setFeeForm({ ...feeForm, term_id: e.target.value })}
              >
                <option value="">Any term</option>
                {terms.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </Field>
            <div className="flex justify-end">
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Add fee item'}
              </button>
            </div>
          </form>
        </div>
      </Modal>

      <Modal
        open={payModal !== null}
        title={`Record payment — ${payModal ? studentName(payModal.student_id) : ''}`}
        onClose={() => setPayModal(null)}
      >
        <form onSubmit={savePayment} className="space-y-4">
          <Field label={`Amount (${currency})`}>
            <input
              type="number"
              min={0}
              step="0.01"
              className="input"
              value={payForm.amount}
              onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
              required
            />
          </Field>
          <Field label="Method">
            <select
              className="input"
              value={payForm.method}
              onChange={(e) => setPayForm({ ...payForm, method: e.target.value as Payment['method'] })}
            >
              <option value="cash">Cash</option>
              <option value="bank">Bank transfer</option>
              <option value="mobile_money">Mobile money</option>
              <option value="card">Card</option>
            </select>
          </Field>
          <Field label="Reference (optional)">
            <input
              className="input"
              value={payForm.reference}
              onChange={(e) => setPayForm({ ...payForm, reference: e.target.value })}
              placeholder="Receipt or transaction number"
            />
          </Field>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" className="btn-secondary" onClick={() => setPayModal(null)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Recording...' : 'Record payment'}
            </button>
          </div>
        </form>
      </Modal>

      <FeeReport
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        school={school}
        invoices={invoices}
        students={students}
        classes={classes}
        terms={terms}
      />
    </div>
  );
}
