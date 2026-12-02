import { useEffect, useState } from 'react';
import { CalendarRange, Plus, Pencil, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { Term } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { PageHeader, Spinner, ErrorNote, EmptyState, Modal, Field, StatusBadge } from '../components/ui';

const emptyForm = { name: '', start_date: '', end_date: '', is_current: false };

export default function Terms() {
  const { school, profile } = useAuth();
  const [terms, setTerms] = useState<Term[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Term | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const canEdit =
    profile?.role === 'school_owner' || profile?.role === 'school_admin' || profile?.role === 'headteacher';

  const load = async () => {
    if (!school) return;
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase
      .from('academic_terms')
      .select('*')
      .order('start_date', { ascending: true, nullsFirst: false });
    if (err) setError(err.message);
    setTerms(data ?? []);
    setLoading(false);
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [school?.id]);

  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (t: Term) => {
    setEditing(t);
    setForm({
      name: t.name,
      start_date: t.start_date ?? '',
      end_date: t.end_date ?? '',
      is_current: t.is_current,
    });
    setModalOpen(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!school) return;
    setSaving(true);
    const payload = {
      name: form.name,
      start_date: form.start_date || null,
      end_date: form.end_date || null,
      is_current: form.is_current,
    };
    let err: { message: string } | null = null;
    if (form.is_current) {
      // only one term can be current
      await supabase.from('academic_terms').update({ is_current: false }).eq('school_id', school.id);
    }
    if (editing) {
      const res = await supabase.from('academic_terms').update(payload).eq('id', editing.id);
      err = res.error;
    } else {
      const res = await supabase.from('academic_terms').insert({ ...payload, school_id: school.id });
      err = res.error;
    }
    setSaving(false);
    if (err) {
      setError(err.message);
      void load();
      return;
    }
    setModalOpen(false);
    void load();
  };

  const remove = async (t: Term) => {
    if (!confirm(`Delete term "${t.name}"? Exams and invoices linked to it will keep their other data.`)) return;
    const { error: err } = await supabase.from('academic_terms').delete().eq('id', t.id);
    if (err) setError(err.message);
    void load();
  };

  return (
    <div>
      <PageHeader
        title="Academic Terms"
        subtitle="Define the school year's terms. Exams and invoices can be linked to a term."
        action={
          canEdit ? (
            <button className="btn-primary" onClick={openAdd}>
              <Plus className="h-4 w-4" /> Add term
            </button>
          ) : undefined
        }
      />

      {error && <div className="mb-4"><ErrorNote message={error} /></div>}

      {loading ? (
        <div className="flex justify-center py-20">
          <Spinner className="h-8 w-8 text-primary-600" />
        </div>
      ) : terms.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<CalendarRange className="h-12 w-12" />}
            title="No terms defined"
            hint="Add terms like 'Term I 2026' so exams and fee invoices can be organized by term."
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {terms.map((t) => (
            <div key={t.id} className="card p-5">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-slate-900 dark:text-white">{t.name}</p>
                    {t.is_current && (
                      <span className="badge bg-primary-100 text-primary-700 dark:bg-primary-900/40 dark:text-primary-300">
                        Current
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    {t.start_date ? new Date(t.start_date).toLocaleDateString() : '—'} –{' '}
                    {t.end_date ? new Date(t.end_date).toLocaleDateString() : '—'}
                  </p>
                </div>
                {canEdit && (
                  <div className="flex gap-1">
                    <button
                      onClick={() => openEdit(t)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
                      aria-label="Edit term"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => void remove(t)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950"
                      aria-label="Delete term"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} title={editing ? 'Edit term' : 'Add term'} onClose={() => setModalOpen(false)}>
        <form onSubmit={save} className="space-y-4">
          <Field label="Term name">
            <input
              className="input"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Term I 2026"
              required
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Start date">
              <input
                type="date"
                className="input"
                value={form.start_date}
                onChange={(e) => setForm({ ...form, start_date: e.target.value })}
              />
            </Field>
            <Field label="End date">
              <input
                type="date"
                className="input"
                value={form.end_date}
                onChange={(e) => setForm({ ...form, end_date: e.target.value })}
              />
            </Field>
          </div>
          <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={form.is_current}
              onChange={(e) => setForm({ ...form, is_current: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500 dark:border-slate-600 dark:bg-slate-800"
            />
            Mark as the current term
          </label>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Save changes' : 'Add term'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
