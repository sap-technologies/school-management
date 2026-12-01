import { useEffect, useState } from 'react';
import { Plus, Wallet, Trash2 } from 'lucide-react';
import { supabase, formatMoney } from '../lib/supabase';
import type { Invoice, Payment, Student } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { PageHeader, Spinner, ErrorNote, EmptyState, Modal, Field, StatusBadge } from '../components/ui';

export default function Fees() {
  const { school, profile } = useAuth();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [invoiceModal, setInvoiceModal] = useState(false);
  const [payModal, setPayModal] = useState<Invoice | null>(null);
  const [saving, setSaving] = useState(false);

  const [invoiceForm, setInvoiceForm] = useState({ student_id: '', total_amount: '' });
  const [payForm, setPayForm] = useState({ amount: '', method: 'cash' as Payment['method'], reference: '' });

  const canManage =
    profile?.role === 'school_owner' || profile?.role === 'school_admin' || profile?.role === 'bursar';

  const load = async () => {
    if (!school) return;
    setLoading(true);
    setError(null);
    const [i, p, s] = await Promise.all([
      supabase.from('invoices').select('*').order('created_at', { ascending: false }),
      supabase.from('payments').select('*').order('paid_at', { ascending: false }),
      supabase.from('students').select('*').order('first_name'),
    ]);
    if (i.error) setError(i.error.message);
    if (p.error) setError(p.error.message);
    if (s.error) setError(s.error.message);
    setInvoices(i.data ?? []);
    setPayments(p.data ?? []);
    setStudents(s.data ?? []);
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
    const { error: err } = await supabase.from('invoices').insert({
      school_id: school.id,
      student_id: invoiceForm.student_id,
      total_amount: Number(invoiceForm.total_amount) || 0,
      paid_amount: 0,
      status: 'unpaid',
    });
    setSaving(false);
    if (err) {
      setError(err.message);
      return;
    }
    setInvoiceModal(false);
    setInvoiceForm({ student_id: '', total_amount: '' });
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
            <button className="btn-primary" onClick={() => setInvoiceModal(true)}>
              <Plus className="h-4 w-4" /> New invoice
            </button>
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
          <Field label={`Amount (${currency})`}>
            <input
              type="number"
              min={0}
              step="0.01"
              className="input"
              value={invoiceForm.total_amount}
              onChange={(e) => setInvoiceForm({ ...invoiceForm, total_amount: e.target.value })}
              required
            />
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
    </div>
  );
}
