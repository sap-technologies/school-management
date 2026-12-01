import { useEffect, useMemo, useState } from 'react';
import { Plus, Search, Users, Pencil, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { SchoolClass, Student } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { PageHeader, Spinner, ErrorNote, EmptyState, Modal, Field, StatusBadge } from '../components/ui';

const emptyForm = {
  first_name: '',
  last_name: '',
  gender: '' as string,
  date_of_birth: '',
  class_id: '',
  admission_no: '',
  guardian_name: '',
  guardian_phone: '',
  guardian_email: '',
  address: '',
  status: 'active' as Student['status'],
};

export default function Students() {
  const { school, profile } = useAuth();
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const canEdit = profile?.role !== 'teacher' && profile?.role !== 'parent' && profile?.role !== 'student';

  const load = async () => {
    if (!school) return;
    setLoading(true);
    setError(null);
    const [studentsRes, classesRes] = await Promise.all([
      supabase.from('students').select('*').order('created_at', { ascending: false }),
      supabase.from('classes').select('*').order('name'),
    ]);
    if (studentsRes.error) setError(studentsRes.error.message);
    if (classesRes.error) setError(classesRes.error.message);
    setStudents(studentsRes.data ?? []);
    setClasses(classesRes.data ?? []);
    setLoading(false);
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [school?.id]);

  const className = (id: string | null) => classes.find((c) => c.id === id)?.name ?? '—';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (classFilter && s.class_id !== classFilter) return false;
      if (!q) return true;
      const name = `${s.first_name} ${s.last_name}`.toLowerCase();
      return name.includes(q) || (s.admission_no ?? '').toLowerCase().includes(q);
    });
  }, [students, search, classFilter]);

  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (s: Student) => {
    setEditing(s);
    setForm({
      first_name: s.first_name,
      last_name: s.last_name,
      gender: s.gender ?? '',
      date_of_birth: s.date_of_birth ?? '',
      class_id: s.class_id ?? '',
      admission_no: s.admission_no ?? '',
      guardian_name: s.guardian_name ?? '',
      guardian_phone: s.guardian_phone ?? '',
      guardian_email: s.guardian_email ?? '',
      address: s.address ?? '',
      status: s.status,
    });
    setModalOpen(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!school) return;
    setSaving(true);
    const payload = {
      first_name: form.first_name,
      last_name: form.last_name,
      gender: form.gender || null,
      date_of_birth: form.date_of_birth || null,
      class_id: form.class_id || null,
      admission_no: form.admission_no || null,
      guardian_name: form.guardian_name || null,
      guardian_phone: form.guardian_phone || null,
      guardian_email: form.guardian_email || null,
      address: form.address || null,
      status: form.status,
    };
    const { error: err } = editing
      ? await supabase.from('students').update(payload).eq('id', editing.id)
      : await supabase.from('students').insert({ ...payload, school_id: school.id });
    setSaving(false);
    if (err) {
      setError(err.message);
      return;
    }
    setModalOpen(false);
    void load();
  };

  const remove = async (s: Student) => {
    if (!confirm(`Remove ${s.first_name} ${s.last_name} from the register? Their attendance, marks and fee records will also be removed.`)) return;
    const { error: err } = await supabase.from('students').delete().eq('id', s.id);
    if (err) setError(err.message);
    void load();
  };

  return (
    <div>
      <PageHeader
        title="Students"
        subtitle={`${filtered.length} student(s)`}
        action={
          canEdit ? (
            <button onClick={openAdd} className="btn-primary">
              <Plus className="h-4 w-4" /> Add student
            </button>
          ) : undefined
        }
      />

      {error && <div className="mb-4"><ErrorNote message={error} /></div>}

      <div className="card mb-4 flex flex-col gap-3 p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            className="input pl-9"
            placeholder="Search by name or admission number..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="input sm:w-56" value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
          <option value="">All classes</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Spinner className="h-8 w-8 text-primary-600" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<Users className="h-12 w-12" />}
            title="No students found"
            hint={students.length === 0 ? 'Add your first student to get started.' : 'Try changing your search or class filter.'}
          />
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800/60">
                <tr>
                  <th className="table-head">Student</th>
                  <th className="table-head">Admission no.</th>
                  <th className="table-head">Class</th>
                  <th className="table-head">Guardian</th>
                  <th className="table-head">Status</th>
                  {canEdit && <th className="table-head text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="table-cell">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-100 text-sm font-semibold text-primary-700 dark:bg-primary-900/40 dark:text-primary-300">
                          {s.first_name[0]}
                          {s.last_name[0]}
                        </div>
                        <div>
                          <p className="font-medium text-slate-900 dark:text-white">
                            {s.first_name} {s.last_name}
                          </p>
                          <p className="text-xs text-slate-400 capitalize">{s.gender ?? ''}</p>
                        </div>
                      </div>
                    </td>
                    <td className="table-cell">{s.admission_no ?? '—'}</td>
                    <td className="table-cell">{className(s.class_id)}</td>
                    <td className="table-cell">
                      <p>{s.guardian_name ?? '—'}</p>
                      {s.guardian_phone && <p className="text-xs text-slate-400">{s.guardian_phone}</p>}
                    </td>
                    <td className="table-cell">
                      <StatusBadge status={s.status} />
                    </td>
                    {canEdit && (
                      <td className="table-cell text-right">
                        <div className="flex justify-end gap-1">
                          <button
                            onClick={() => openEdit(s)}
                            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
                            aria-label="Edit student"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => void remove(s)}
                            className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950"
                            aria-label="Delete student"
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

      <Modal open={modalOpen} title={editing ? 'Edit student' : 'Add student'} onClose={() => setModalOpen(false)}>
        <form onSubmit={save} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="First name">
              <input
                className="input"
                value={form.first_name}
                onChange={(e) => setForm({ ...form, first_name: e.target.value })}
                required
              />
            </Field>
            <Field label="Last name">
              <input
                className="input"
                value={form.last_name}
                onChange={(e) => setForm({ ...form, last_name: e.target.value })}
                required
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Gender">
              <select
                className="input"
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
              >
                <option value="">Select...</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </Field>
            <Field label="Date of birth">
              <input
                type="date"
                className="input"
                value={form.date_of_birth}
                onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Class">
              <select
                className="input"
                value={form.class_id}
                onChange={(e) => setForm({ ...form, class_id: e.target.value })}
              >
                <option value="">Unassigned</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Admission number">
              <input
                className="input"
                value={form.admission_no}
                onChange={(e) => setForm({ ...form, admission_no: e.target.value })}
                placeholder="e.g. ADM-0001"
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Guardian name">
              <input
                className="input"
                value={form.guardian_name}
                onChange={(e) => setForm({ ...form, guardian_name: e.target.value })}
              />
            </Field>
            <Field label="Guardian phone">
              <input
                className="input"
                value={form.guardian_phone}
                onChange={(e) => setForm({ ...form, guardian_phone: e.target.value })}
              />
            </Field>
          </div>
          <Field label="Guardian email">
            <input
              type="email"
              className="input"
              value={form.guardian_email}
              onChange={(e) => setForm({ ...form, guardian_email: e.target.value })}
            />
          </Field>
          <Field label="Address">
            <input
              className="input"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </Field>
          <Field label="Status">
            <select
              className="input"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as Student['status'] })}
            >
              <option value="active">Active</option>
              <option value="transferred">Transferred</option>
              <option value="withdrawn">Withdrawn</option>
            </select>
          </Field>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Save changes' : 'Add student'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
