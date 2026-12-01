import { useEffect, useState } from 'react';
import { ClipboardCheck, Check } from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { Attendance, SchoolClass, Student } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { PageHeader, Spinner, ErrorNote, EmptyState } from '../components/ui';

type MarkValue = Attendance['status'];

const statusOptions: { value: MarkValue; label: string; activeClass: string }[] = [
  { value: 'present', label: 'P', activeClass: 'bg-emerald-500 text-white' },
  { value: 'absent', label: 'A', activeClass: 'bg-red-500 text-white' },
  { value: 'late', label: 'L', activeClass: 'bg-amber-500 text-white' },
  { value: 'excused', label: 'E', activeClass: 'bg-sky-500 text-white' },
];

export default function AttendancePage() {
  const { school, profile } = useAuth();
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [classId, setClassId] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [marks, setMarks] = useState<Record<string, MarkValue>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const canMark = profile?.role !== 'parent' && profile?.role !== 'student';

  useEffect(() => {
    if (!school) return;
    (async () => {
      setLoading(true);
      setError(null);
      const [c, s] = await Promise.all([
        supabase.from('classes').select('*').order('name'),
        supabase.from('students').select('*').eq('status', 'active').order('first_name'),
      ]);
      if (c.error) setError(c.error.message);
      if (s.error) setError(s.error.message);
      const classList = c.data ?? [];
      setClasses(classList);
      setStudents(s.data ?? []);
      if (classList.length > 0) setClassId((prev) => prev || classList[0].id);
      setLoading(false);
    })();
  }, [school]);

  useEffect(() => {
    if (!school || !classId || !date) return;
    (async () => {
      const { data, error: err } = await supabase
        .from('attendance')
        .select('*')
        .eq('date', date)
        .eq('class_id', classId);
      if (err) {
        setError(err.message);
        return;
      }
      const next: Record<string, MarkValue> = {};
      for (const row of data ?? []) next[row.student_id] = row.status;
      setMarks(next);
      setSaved(false);
    })();
  }, [school, classId, date]);

  const classStudents = students.filter((s) => s.class_id === classId);

  const mark = (studentId: string, status: MarkValue) => {
    setMarks((m) => ({ ...m, [studentId]: status }));
    setSaved(false);
  };

  const markAllPresent = () => {
    const next: Record<string, MarkValue> = {};
    for (const s of classStudents) next[s.id] = 'present';
    setMarks(next);
    setSaved(false);
  };

  const save = async () => {
    if (!school || !profile) return;
    setSaving(true);
    setError(null);
    const rows = classStudents.map((s) => ({
      school_id: school.id,
      student_id: s.id,
      class_id: classId,
      date,
      status: marks[s.id] ?? 'present',
      recorded_by: profile.id,
    }));
    const { error: err } = await supabase
      .from('attendance')
      .upsert(rows, { onConflict: 'student_id,date' });
    setSaving(false);
    if (err) {
      setError(err.message);
      return;
    }
    setSaved(true);
  };

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Spinner className="h-8 w-8 text-primary-600" />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Attendance" subtitle="Take the daily register for each class." />

      {error && <div className="mb-4"><ErrorNote message={error} /></div>}

      <div className="card mb-4 flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">Class</label>
          <select className="input" value={classId} onChange={(e) => setClassId(e.target.value)}>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">Date</label>
          <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        {canMark && classStudents.length > 0 && (
          <button className="btn-secondary" onClick={markAllPresent}>
            <Check className="h-4 w-4" /> All present
          </button>
        )}
      </div>

      {classes.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<ClipboardCheck className="h-12 w-12" />}
            title="No classes yet"
            hint="Create a class first, then take attendance for it here."
          />
        </div>
      ) : classStudents.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<ClipboardCheck className="h-12 w-12" />}
            title="No students in this class"
            hint="Assign students to this class on the Students page first."
          />
        </div>
      ) : (
        <div className="card overflow-hidden">
          <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
            <thead className="bg-slate-50 dark:bg-slate-800/60">
              <tr>
                <th className="table-head">Student</th>
                {canMark && (
                  <th className="table-head text-right">
                    <span className="mr-2 text-xs normal-case text-slate-400">P=Present A=Absent L=Late E=Excused</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {classStudents.map((s) => (
                <tr key={s.id}>
                  <td className="table-cell">
                    <p className="font-medium text-slate-900 dark:text-white">
                      {s.first_name} {s.last_name}
                    </p>
                    <p className="text-xs text-slate-400">{s.admission_no ?? ''}</p>
                  </td>
                  {canMark && (
                    <td className="table-cell">
                      <div className="flex justify-end gap-1.5">
                        {statusOptions.map((opt) => {
                          const active = (marks[s.id] ?? 'present') === opt.value;
                          return (
                            <button
                              key={opt.value}
                              onClick={() => mark(s.id, opt.value)}
                              className={`h-8 w-8 rounded-lg text-xs font-bold transition-colors ${
                                active ? opt.activeClass : 'bg-slate-100 text-slate-500 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700'
                              }`}
                              aria-label={`${opt.value} for ${s.first_name}`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {canMark && (
            <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 dark:border-slate-800">
              <span className="text-sm text-slate-500 dark:text-slate-400">
                {Object.keys(marks).length} of {classStudents.length} marked
              </span>
              <div className="flex items-center gap-3">
                {saved && (
                  <span className="text-sm font-medium text-emerald-600 dark:text-emerald-400">Register saved</span>
                )}
                <button className="btn-primary" onClick={() => void save()} disabled={saving}>
                  {saving ? 'Saving...' : 'Save register'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
