import { useEffect, useState } from 'react';
import { Building2, CheckCircle2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { School } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { PageHeader, ErrorNote, Field, Spinner } from '../components/ui';

export default function Settings() {
  const { school, profile } = useAuth();
  const [form, setForm] = useState({
    name: '',
    short_name: '',
    country: '',
    currency: '',
    motto: '',
    address: '',
    phone: '',
    email: '',
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!school) return;
    setForm({
      name: school.name,
      short_name: school.short_name ?? '',
      country: school.country,
      currency: school.currency,
      motto: school.motto ?? '',
      address: school.address ?? '',
      phone: school.phone ?? '',
      email: school.email ?? '',
    });
  }, [school]);

  if (!school) {
    return (
      <div className="flex justify-center py-24">
        <Spinner className="h-8 w-8 text-primary-600" />
      </div>
    );
  }

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSaved(false);
    const payload: Partial<School> = {
      name: form.name,
      short_name: form.short_name || null,
      country: form.country,
      currency: form.currency.toUpperCase().slice(0, 3),
      motto: form.motto || null,
      address: form.address || null,
      phone: form.phone || null,
      email: form.email || null,
    };
    const { error: err } = await supabase.from('schools').update(payload).eq('id', school.id);
    setSaving(false);
    if (err) {
      setError(err.message);
      return;
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
    window.location.reload();
  };

  const roleLabel: Record<string, string> = {
    school_owner: 'School Owner',
    school_admin: 'Administrator',
    headteacher: 'Headteacher',
    bursar: 'Bursar',
    teacher: 'Teacher',
    parent: 'Parent',
    student: 'Student',
  };

  return (
    <div>
      <PageHeader title="Settings" subtitle="Your school's profile and regional preferences." />

      {error && <div className="mb-4"><ErrorNote message={error} /></div>}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="card p-6 lg:col-span-2">
          <div className="mb-4 flex items-center gap-3">
            <div className="rounded-lg bg-primary-50 p-2.5 text-primary-600 dark:bg-primary-900/40 dark:text-primary-300">
              <Building2 className="h-5 w-5" />
            </div>
            <h2 className="font-semibold text-slate-900 dark:text-white">School profile</h2>
          </div>
          <form onSubmit={save} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="School name">
                <input
                  className="input"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </Field>
              <Field label="Short name">
                <input
                  className="input"
                  value={form.short_name}
                  onChange={(e) => setForm({ ...form, short_name: e.target.value })}
                  placeholder="e.g. SA"
                />
              </Field>
              <Field label="Country">
                <input
                  className="input"
                  value={form.country}
                  onChange={(e) => setForm({ ...form, country: e.target.value })}
                  required
                />
              </Field>
              <Field label="Currency code">
                <input
                  className="input"
                  value={form.currency}
                  onChange={(e) => setForm({ ...form, currency: e.target.value.toUpperCase() })}
                  maxLength={3}
                  required
                />
              </Field>
              <Field label="Motto">
                <input
                  className="input"
                  value={form.motto}
                  onChange={(e) => setForm({ ...form, motto: e.target.value })}
                />
              </Field>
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
              <Field label="Address">
                <input
                  className="input"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                />
              </Field>
            </div>
            <div className="flex items-center gap-3">
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save settings'}
              </button>
              {saved && (
                <span className="flex items-center gap-1.5 text-sm font-medium text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" /> Saved
                </span>
              )}
            </div>
          </form>
        </div>

        <div className="card h-fit p-6">
          <h2 className="font-semibold text-slate-900 dark:text-white">Your account</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Signed in as</dt>
              <dd className="font-medium text-slate-900 dark:text-white">{profile?.full_name || '—'}</dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Role</dt>
              <dd className="font-medium text-slate-900 dark:text-white">
                {profile ? roleLabel[profile.role] ?? profile.role : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Plan</dt>
              <dd>
                <span className="badge bg-primary-100 capitalize text-primary-700 dark:bg-primary-900/40 dark:text-primary-300">
                  {school.plan}
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Member since</dt>
              <dd className="font-medium text-slate-900 dark:text-white">
                {new Date(school.created_at).toLocaleDateString()}
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}
