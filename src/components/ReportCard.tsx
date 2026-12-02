import { useEffect, useMemo, useState } from 'react';
import { Printer } from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { Exam, Mark, School, SchoolClass, Student } from '../lib/supabase';
import { Modal } from './ui';

function gradeFor(percent: number): string {
  if (percent >= 80) return 'A';
  if (percent >= 70) return 'B';
  if (percent >= 60) return 'C';
  if (percent >= 50) return 'D';
  return 'F';
}

export default function ReportCard({
  open,
  onClose,
  student,
  school,
  classes,
  exams,
}: {
  open: boolean;
  onClose: () => void;
  student: Student | null;
  school: School | null;
  classes: SchoolClass[];
  exams: Exam[];
}) {
  const [marks, setMarks] = useState<Mark[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !student) return;
    (async () => {
      setLoading(true);
      setError(null);
      const { data, error: err } = await supabase.from('marks').select('*').eq('student_id', student.id);
      if (err) setError(err.message);
      setMarks(data ?? []);
      setLoading(false);
    })();
  }, [open, student]);

  const rows = useMemo(() => {
    if (!student) return [];
    const classExamIds = new Set(
      exams.filter((e) => !e.class_id || e.class_id === student.class_id).map((e) => e.id)
    );
    return marks
      .filter((m) => classExamIds.has(m.exam_id) && m.score !== null)
      .map((m) => {
        const exam = exams.find((e) => e.id === m.exam_id);
        const percent = exam ? (Number(m.score) / Number(exam.max_marks)) * 100 : null;
        return {
          exam,
          score: Number(m.score),
          percent,
          grade: percent === null ? '—' : gradeFor(percent),
        };
      })
      .filter((r) => r.exam);
  }, [marks, exams, student]);

  const avgPercent =
    rows.length > 0
      ? Math.round(rows.reduce((sum, r) => sum + (r.percent ?? 0), 0) / rows.length)
      : null;
  const className = student?.class_id ? classes.find((c) => c.id === student.class_id)?.name : null;

  if (!open || !student) return null;

  return (
    <Modal open={open} title="Report card" onClose={onClose}>
      <div className="print-area space-y-4">
        <div className="text-center">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">{school?.name}</h2>
          {school?.motto && <p className="text-xs italic text-slate-500 dark:text-slate-400">{school.motto}</p>}
          <p className="mt-1 text-sm font-semibold text-slate-700 dark:text-slate-300">Student Report Card</p>
        </div>
        <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-3 text-sm dark:bg-slate-800/60">
          <div>
            <span className="text-slate-500 dark:text-slate-400">Student: </span>
            <span className="font-medium text-slate-900 dark:text-white">
              {student.first_name} {student.last_name}
            </span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400">Adm. no: </span>
            <span className="font-medium text-slate-900 dark:text-white">{student.admission_no ?? '—'}</span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400">Class: </span>
            <span className="font-medium text-slate-900 dark:text-white">{className ?? '—'}</span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400">Issued: </span>
            <span className="font-medium text-slate-900 dark:text-white">
              {new Date().toLocaleDateString()}
            </span>
          </div>
        </div>

        {loading ? (
          <p className="py-6 text-center text-sm text-slate-500">Loading results...</p>
        ) : error ? (
          <p className="py-6 text-center text-sm text-red-600">{error}</p>
        ) : rows.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">No recorded marks for this student yet.</p>
        ) : (
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700">
                <th className="py-2 text-left font-semibold text-slate-600 dark:text-slate-300">Assessment</th>
                <th className="py-2 text-right font-semibold text-slate-600 dark:text-slate-300">Score</th>
                <th className="py-2 text-right font-semibold text-slate-600 dark:text-slate-300">%</th>
                <th className="py-2 text-right font-semibold text-slate-600 dark:text-slate-300">Grade</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.exam!.id} className="border-b border-slate-100 dark:border-slate-800">
                  <td className="py-2 text-slate-800 dark:text-slate-200">
                    {r.exam!.name}
                    <span className="text-xs text-slate-400"> · out of {Number(r.exam!.max_marks)}</span>
                  </td>
                  <td className="py-2 text-right text-slate-800 dark:text-slate-200">{r.score}</td>
                  <td className="py-2 text-right text-slate-800 dark:text-slate-200">
                    {r.percent === null ? '—' : `${Math.round(r.percent)}%`}
                  </td>
                  <td className="py-2 text-right font-bold text-slate-900 dark:text-white">{r.grade}</td>
                </tr>
              ))}
              <tr>
                <td className="py-2 font-semibold text-slate-900 dark:text-white">Overall average</td>
                <td className="py-2" />
                <td className="py-2 text-right font-bold text-primary-600 dark:text-primary-400">{avgPercent}%</td>
                <td className="py-2 text-right font-bold text-slate-900 dark:text-white">
                  {avgPercent === null ? '—' : gradeFor(avgPercent)}
                </td>
              </tr>
            </tbody>
          </table>
        )}

        <div className="flex justify-end print:hidden">
          <button className="btn-secondary" onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> Print
          </button>
        </div>
      </div>
    </Modal>
  );
}
