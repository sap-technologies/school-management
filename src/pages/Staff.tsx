import { useEffect, useState } from 'react';
import { Plus, Search, Users, Pencil, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { Staff } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { PageHeader, Spinner, ErrorNote, EmptyState, Modal, Field } from '../components/ui';

const emptyForm = {
  full_name: '',
  staff_no: '',
  department: '',
  role_title: '',
  phone: '',
  email: '',
  is_teaching: true,
};

export default function StaffPage() {
  const { school, profile } = useAuth();
  const [staff, setStaff] = useState<Staff[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Staff | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const canEdit =
    profile?.role === 'school_owner' || profile?.role === 'school_admin' || profile?.role === 'headteacher';

  const load = async () => {
    if (!school) return;
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase.from('staff').select('*').order('full_name');
    if (err) setError(err.message);
    setStaff(data ?? []);
    setLoading(false);
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [school?.id]);

  const filtered = staff.filter((s) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      s.full_name.toLowerCase().includes(q) ||
      (s.department ?? '').toLowerCase().includes(q) ||
      (s.role_title ?? '').toLowerCase().includes(q)
    );
  });

  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (s: Staff) => {
    setEditing(s);
    setForm({
      full_name: s.full_name,
      staff_no: s.staff_no ?? '',
      department: s.department ?? '',
      role_title: s.role_title ?? '',
      phone: s.phone ?? '',
      email: s.email ?? '',
      is_teaching: s.is_teaching,
    });
    setModalOpen(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!school) return;
    setSaving(true);
    const payload = {
      full_name: form.full_name,
      staff_no: form.staff_no || null,
      department: form.department || null,
      role_title: form.role_title || null,
      phone: form.phone || null,
      email: form.email || null,
      is_teaching: form.is_teaching,
    };
    const { error: err } = editing
      ? await supabase.from('staff').update(payload).eq('id', editing.id)
      : await supabase.from('staff').insert({ ...payload, school_id: school.id });
    setSaving(false);
    if (err) {
      setError(err.message);
      return;
    }
    setModalOpen(false);
    void load();
  };

  const remove = async (s: Staff) => {
    if (!confirm(`Remove ${s.full_name} from staff?`)) return;
    const { error: err } = await supabase.from('staff').delete().eq('id', s.id);
    if (err) setError(err.message);
    void load();
  };

  return (
    <div>
      <PageHeader
        title="Staff"
        subtitle={`${filtered.length} staff member(s)`}
        action={
          canEdit ? (
            <button className="btn-primary" onClick={openAdd}>
              <Plus className="h-4 w-4" /> Add staff
            </button>
          ) : undefined
        }
      />

      {error && <div className="mb-4"><ErrorNote message={error} /></div>}

      <div className="card mb-4 p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            className="input pl-9"
            placeholder="Search by name, department, or role..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Spinner className="h-8 w-8 text-primary-600" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<Users className="h-12 w-12" />}
            title="No staff yet"
            hint="Add teachers and administrative staff. Teachers can then be assigned as class teachers."
          />
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800/60">
                <tr>
                  <th className="table-head">Name</th>
                  <th className="table-head">Staff no.</th>
                  <th className="table-head">Department</th>
                  <th className="table-head">Role</th>
                  <th className="table-head">Contact</th>
                  {canEdit && <th className="table-head text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="table-cell">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-100 text-sm font-semibold text-accent-700 dark:bg-accent-900/40 dark:text-accent-300">
                          {s.full_name
                            .split(' ')
                            .map((p) => p[0])
                            .slice(0, 2)
                            .join('')
                            .toUpperCase()}
                        </div>
                        <div>
                          <p className="font-medium text-slate-900 dark:text-white">{s.full_name}</p>
                          <p className="text-xs text-slate-400">{s.is_teaching ? 'Teaching' : 'Non-teaching'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="table-cell">{s.staff_no ?? '—'}</td>
                    <td className="table-cell">{s.department ?? '—'}</td>
                    <td className="table-cell">{s.role_title ?? '—'}</td>
                    <td className="table-cell">
                      <p>{s.phone ?? '—'}</p>
                      {s.email && <p className="text-xs text-slate-400">{s.email}</p>}
                    </td>
                    {canEdit && (
                      <td className="table-cell text-right">
                        <div className="flex justify-end gap-1">
                          <button
                            onClick={() => openEdit(s)}
                            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
                            aria-label="Edit staff"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => void remove(s)}
                            className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950"
                            aria-label="Delete staff"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={modalOpen} title={editing ? 'Edit staff member' : 'Add staff member'} onClose={() => setModalOpen(false)}>
        <form onSubmit={save} className="space-y-4">
          <Field label="Full name">
            <input
              className="input"
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              required
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Staff number">
              <input
                className="input"
                value={form.staff_no}
                onChange={(e) => setForm({ ...form, staff_no: e.target.value })}
                placeholder="e.g. STF-001"
              />
            </Field>
            <Field label="Department">
              <input
                className="input"
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                placeholder="e.g. Sciences"
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Role title">
              <input
                className="input"
                value={form.role_title}
                onChange={(e) => setForm({ ...form, role_title: e.target.value })}
                placeholder="e.g. Maths Teacher"
              />
            </Field>
            <Field label="Type">
              <select
                className="input"
                value={form.is_teaching ? 'teaching' : 'non'}
                onChange={(e) => setForm({ ...form, is_teaching: e.target.value === 'teaching' })}
              >
                <option value="teaching">Teaching staff</option>
                <option value="non">Non-teaching staff</option>
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Phone">
              <input
                className="input"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </Field>
            <Field label="Email">
              <input
                type="email"
                className="input"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </Field>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Save changes' : 'Add staff'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
