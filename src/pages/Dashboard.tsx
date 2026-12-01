import { useEffect, useState } from 'react';
import { Users, School, ClipboardCheck, Wallet, TrendingUp, TrendingDown } from 'lucide-react';
import { supabase, formatMoney } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { PageHeader, Spinner, ErrorNote, EmptyState } from '../components/ui';

interface Stats {
  students: number;
  classes: number;
  presentToday: number;
  totalToday: number;
  billed: number;
  collected: number;
}

export default function Dashboard() {
  const { school } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!school) return;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const today = new Date().toISOString().slice(0, 10);
        const [students, classes, attToday, invoices] = await Promise.all([
          supabase.from('students').select('id', { count: 'exact', head: true }).eq('status', 'active'),
          supabase.from('classes').select('id', { count: 'exact', head: true }),
          supabase.from('attendance').select('status').eq('date', today),
          supabase.from('invoices').select('total_amount, paid_amount'),
        ]);
        if (students.error) throw students.error;
        if (classes.error) throw classes.error;
        if (attToday.error) throw attToday.error;
        if (invoices.error) throw invoices.error;

        const att = attToday.data ?? [];
        const inv = invoices.data ?? [];
        setStats({
          students: students.count ?? 0,
          classes: classes.count ?? 0,
          presentToday: att.filter((a) => a.status === 'present' || a.status === 'late').length,
          totalToday: att.length,
          billed: inv.reduce((sum, i) => sum + Number(i.total_amount), 0),
          collected: inv.reduce((sum, i) => sum + Number(i.paid_amount), 0),
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load dashboard');
      } finally {
        setLoading(false);
      }
    })();
  }, [school]);

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Spinner className="h-8 w-8 text-primary-600" />
      </div>
    );
  }
  if (error) return <ErrorNote message={error} />;

  const attendanceRate = stats && stats.totalToday > 0 ? Math.round((stats.presentToday / stats.totalToday) * 100) : null;
  const outstanding = stats ? stats.billed - stats.collected : 0;
  const collectionRate = stats && stats.billed > 0 ? Math.round((stats.collected / stats.billed) * 100) : null;

  const cards = [
    {
      label: 'Active students',
      value: stats?.students ?? 0,
      icon: Users,
      tint: 'bg-primary-50 text-primary-600 dark:bg-primary-900/40 dark:text-primary-300',
    },
    {
      label: 'Classes',
      value: stats?.classes ?? 0,
      icon: School,
      tint: 'bg-sky-50 text-sky-600 dark:bg-sky-900/40 dark:text-sky-300',
    },
    {
      label: 'Attendance today',
      value: attendanceRate === null ? 'Not taken' : `${attendanceRate}%`,
      icon: ClipboardCheck,
      tint: 'bg-amber-50 text-amber-600 dark:bg-amber-900/40 dark:text-amber-300',
    },
    {
      label: 'Fees collected',
      value: school ? formatMoney(stats?.collected ?? 0, school.currency) : '—',
      icon: Wallet,
      tint: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/40 dark:text-emerald-300',
    },
  ];

  return (
    <div>
      <PageHeader
        title={`Good day, ${school?.name ?? 'Welcome'}`}
        subtitle="Here is an overview of your school today."
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, icon: Icon, tint }) => (
          <div key={label} className="card p-5">
            <div className="flex items-center justify-between">
              <div className={`rounded-lg p-2.5 ${tint}`}>
                <Icon className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-4 text-2xl font-bold text-slate-900 dark:text-white">{value}</p>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{label}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="card p-6">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-slate-900 dark:text-white">Fee collection</h3>
            {collectionRate !== null && (
              <span className="badge bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
                {collectionRate}% collected
              </span>
            )}
          </div>
          <div className="mt-4 space-y-3">
            <div>
              <div className="flex justify-between text-sm text-slate-500 dark:text-slate-400">
                <span>Collected</span>
                <span>{formatMoney(stats?.collected ?? 0, school?.currency ?? 'USD')}</span>
              </div>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-primary-500 transition-all"
                style={{ width: `${Math.min(collectionRate ?? 0, 100)}%` }}
              />
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-500 dark:text-slate-400">Total billed</span>
              <span className="font-medium text-slate-700 dark:text-slate-200">
                {formatMoney(stats?.billed ?? 0, school?.currency ?? 'USD')}
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
                <TrendingDown className="h-4 w-4 text-red-500" /> Outstanding
              </span>
              <span className="font-medium text-red-600 dark:text-red-400">
                {formatMoney(outstanding, school?.currency ?? 'USD')}
              </span>
            </div>
          </div>
        </div>

        <div className="card p-6">
          <h3 className="font-semibold text-slate-900 dark:text-white">Attendance today</h3>
          {stats?.totalToday ? (
            <div className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Present</span>
                <span className="font-medium text-emerald-600 dark:text-emerald-400">
                  {stats.presentToday} of {stats.totalToday}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-emerald-500"
                  style={{ width: `${Math.min((stats.presentToday / stats.totalToday) * 100, 100)}%` }}
                />
              </div>
              <p className="text-slate-500 dark:text-slate-400">
                {stats.totalToday - stats.presentToday} student(s) not marked present.
              </p>
            </div>
          ) : (
            <EmptyState
              icon={<ClipboardCheck className="h-10 w-10" />}
              title="Attendance not taken yet"
              hint="Go to the Attendance page to mark today's register for your classes."
            />
          )}
        </div>
      </div>
    </div>
  );
}
