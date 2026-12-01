import { useEffect, useState } from 'react';
import { Plus, School, BookOpen, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { SchoolClass, Subject, Staff } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { PageHeader, Spinner, ErrorNote, EmptyState, Modal, Field } from '../components/ui';

export default function Classes() {
  const { school, profile } = useAuth();
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [classModal, setClassModal] = useState(false);
  const [subjectModal, setSubjectModal] = useState(false);
  const [saving, setSaving] = useState(false);

  const [classForm, setClassForm] = useState({ name: '', level: '', stream: '', capacity: '40', class_teacher_id: '' });
  const [subjectForm, setSubjectForm] = useState({ name: '', code: '' });

  const canEdit =
    profile?.role === 'school_owner' || profile?.role === 'school_admin' || profile?.role === 'headteacher';

  const load = async () => {
    if (!school) return;
    setLoading(true);
    setError(null);
    const [c, s, st] = await Promise.all([
      supabase.from('classes').select('*').order('name'),
      supabase.from('subjects').select('*').order('name'),
      supabase.from('staff').select('*').order('full_name'),
    ]);
    if (c.error) setError(c.error.message);
    if (s.error) setError(s.error.message);
    if (st.error) setError(st.error.message);
    setClasses(c.data ?? []);
    setSubjects(s.data ?? []);
    setStaff(st.data ?? []);
    setLoading(false);
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [school?.id]);

  const saveClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!school) return;
    setSaving(true);
    const { error: err } = await supabase.from('classes').insert({
      school_id: school.id,
      name: classForm.name,
      level: classForm.level || null,
      stream: classForm.stream || null,
      capacity: Number(classForm.capacity) || 40,
      class_teacher_id: classForm.class_teacher_id || null,
    });
    setSaving(false);
    if (err) {
      setError(err.message);
      return;
    }
    setClassModal(false);
    setClassForm({ name: '', level: '', stream: '', capacity: '40', class_teacher_id: '' });
    void load();
  };

  const saveSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!school) return;
    setSaving(true);
    const { error: err } = await supabase.from('subjects').insert({
      school_id: school.id,
      name: subjectForm.name,
      code: subjectForm.code || null,
    });
    setSaving(false);
    if (err) {
      setError(err.message);
      return;
    }
    setSubjectModal(false);
    setSubjectForm({ name: '', code: '' });
    void load();
  };

  const removeClass = async (c: SchoolClass) => {
    if (!confirm(`Delete class "${c.name}"? Students will be unassigned but not deleted.`)) return;
    const { error: err } = await supabase.from('classes').delete().eq('id', c.id);
    if (err) setError(err.message);
    void load();
  };

  const removeSubject = async (s: Subject) => {
    if (!confirm(`Delete subject "${s.name}"?`)) return;
    const { error: err } = await supabase.from('subjects').delete().eq('id', s.id);
    if (err) setError(err.message);
    void load();
  };

  return (
    <div>
      <PageHeader
        title="Classes & Subjects"
        subtitle="Organize your school's classes, streams, and subjects."
        action={
          canEdit ? (
            <div className="flex gap-2">
              <button className="btn-secondary" onClick={() => setSubjectModal(true)}>
                <BookOpen className="h-4 w-4" /> Add subject
              </button>
              <button className="btn-primary" onClick={() => setClassModal(true)}>
                <Plus className="h-4 w-4" /> Add class
              </button>
            </div>
          ) : undefined
        }
      />

      {error && <div className="mb-4"><ErrorNote message={error} /></div>}

      {loading ? (
        <div className="flex justify-center py-20">
          <Spinner className="h-8 w-8 text-primary-600" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <div>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Classes ({classes.length})
            </h2>
            {classes.length === 0 ? (
              <div className="card">
                <EmptyState
                  icon={<School className="h-12 w-12" />}
                  title="No classes yet"
                  hint="Create classes like 'Grade 5' or 'Senior Two Blue' to place students in."
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {classes.map((c) => {
                  const teacher = staff.find((s) => s.id === c.class_teacher_id);
                  return (
                    <div key={c.id} className="card p-4">
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-white">{c.name}</p>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            Capacity {c.capacity}
                            {c.level ? ` · Level ${c.level}` : ''}
                            {c.stream ? ` · Stream ${c.stream}` : ''}
                          </p>
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            {teacher ? `Teacher: ${teacher.full_name}` : 'No class teacher assigned'}
                          </p>
                        </div>
                        {canEdit && (
                          <button
                            onClick={() => void removeClass(c)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950"
                            aria-label="Delete class"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Subjects ({subjects.length})
            </h2>
            {subjects.length === 0 ? (
              <div className="card">
                <EmptyState
                  icon={<BookOpen className="h-12 w-12" />}
                  title="No subjects yet"
                  hint="Add subjects like Mathematics or English that exams will be taken in."
                />
              </div>
            ) : (
              <div className="card divide-y divide-slate-100 dark:divide-slate-800">
                {subjects.map((s) => (
                  <div key={s.id} className="flex items-center justify-between px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="rounded-lg bg-accent-50 p-2 text-accent-600 dark:bg-accent-900/40 dark:text-accent-300">
                        <BookOpen className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-slate-900 dark:text-white">{s.name}</p>
                        {s.code && <p className="text-xs text-slate-400">{s.code}</p>}
                      </div>
                    </div>
                    {canEdit && (
                      <button
                        onClick={() => void removeSubject(s)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950"
                        aria-label="Delete subject"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <Modal open={classModal} title="Add class" onClose={() => setClassModal(false)}>
        <form onSubmit={saveClass} className="space-y-4">
          <Field label="Class name">
            <input
              className="input"
              value={classForm.name}
              onChange={(e) => setClassForm({ ...classForm, name: e.target.value })}
              placeholder="e.g. Grade 5 Blue"
              required
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Level (optional)">
              <input
                className="input"
                value={classForm.level}
                onChange={(e) => setClassForm({ ...classForm, level: e.target.value })}
                placeholder="e.g. P5 / S2"
              />
            </Field>
            <Field label="Stream (optional)">
              <input
                className="input"
                value={classForm.stream}
                onChange={(e) => setClassForm({ ...classForm, stream: e.target.value })}
                placeholder="e.g. Blue"
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Capacity">
              <input
                type="number"
                min={1}
                className="input"
                value={classForm.capacity}
                onChange={(e) => setClassForm({ ...classForm, capacity: e.target.value })}
              />
            </Field>
            <Field label="Class teacher">
              <select
                className="input"
                value={classForm.class_teacher_id}
                onChange={(e) => setClassForm({ ...classForm, class_teacher_id: e.target.value })}
              >
                <option value="">None</option>
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.full_name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" className="btn-secondary" onClick={() => setClassModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Add class'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={subjectModal} title="Add subject" onClose={() => setSubjectModal(false)}>
        <form onSubmit={saveSubject} className="space-y-4">
          <Field label="Subject name">
            <input
              className="input"
              value={subjectForm.name}
              onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })}
              placeholder="e.g. Mathematics"
              required
            />
          </Field>
          <Field label="Code (optional)">
            <input
              className="input"
              value={subjectForm.code}
              onChange={(e) => setSubjectForm({ ...subjectForm, code: e.target.value })}
              placeholder="e.g. MATH"
            />
          </Field>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" className="btn-secondary" onClick={() => setSubjectModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Add subject'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
