import { useEffect, useState } from 'react';
import { Megaphone, Plus, Pin, Trash2, PinOff } from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { Announcement, Profile } from '../lib/supabase';

interface Person {
  id: string;
  full_name: string;
}
import { useAuth } from '../lib/auth';
import { PageHeader, Spinner, ErrorNote, EmptyState, Modal, Field } from '../components/ui';

export default function Announcements() {
  const { school, profile } = useAuth();
  const [items, setItems] = useState<Announcement[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ title: '', body: '', pinned: false });

  const canPost =
    profile?.role === 'school_owner' || profile?.role === 'school_admin' || profile?.role === 'headteacher';

  const load = async () => {
    if (!school) return;
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase
      .from('announcements')
      .select('*')
      .order('pinned', { ascending: false })
      .order('created_at', { ascending: false });
    if (err) setError(err.message);
    setItems(data ?? []);
    setLoading(false);
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [school?.id]);

  useEffect(() => {
    if (!canPost || !school) return;
    (async () => {
      const { data } = await supabase
        .from('profiles')
        .select('id, full_name')
        .eq('school_id', school.id);
      setPeople((data as Person[]) ?? []);
    })();
  }, [canPost, school]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!school || !profile) return;
    setSaving(true);
    const { error: err } = await supabase.from('announcements').insert({
      school_id: school.id,
      title: form.title,
      body: form.body,
      pinned: form.pinned,
      created_by: profile.id,
    });
    setSaving(false);
    if (err) {
      setError(err.message);
      return;
    }
    setModalOpen(false);
    setForm({ title: '', body: '', pinned: false });
    void load();
  };

  const togglePin = async (a: Announcement) => {
    const { error: err } = await supabase.from('announcements').update({ pinned: !a.pinned }).eq('id', a.id);
    if (err) {
      setError(err.message);
      return;
    }
    void load();
  };

  const remove = async (a: Announcement) => {
    if (!confirm(`Delete announcement "${a.title}"?`)) return;
    const { error: err } = await supabase.from('announcements').delete().eq('id', a.id);
    if (err) setError(err.message);
    void load();
  };

  const authorName = (id: string | null) => people.find((p) => p.id === id)?.full_name ?? 'School office';

  return (
    <div>
      <PageHeader
        title="Announcements"
        subtitle="News and notices for your whole school."
        action={
          canPost ? (
            <button className="btn-primary" onClick={() => setModalOpen(true)}>
              <Plus className="h-4 w-4" /> Post announcement
            </button>
          ) : undefined
        }
      />

      {error && <div className="mb-4"><ErrorNote message={error} /></div>}

      {loading ? (
        <div className="flex justify-center py-20">
          <Spinner className="h-8 w-8 text-primary-600" />
        </div>
      ) : items.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<Megaphone className="h-12 w-12" />}
            title="No announcements yet"
            hint={
              canPost
                ? 'Post your first notice — for example, a resumption date or PTA meeting.'
                : 'School notices will appear here when they are posted.'
            }
          />
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((a) => (
            <div key={a.id} className={`card p-5 ${a.pinned ? 'border-l-4 border-l-accent-500' : ''}`}>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    {a.pinned && <Pin className="h-4 w-4 text-accent-500" />}
                    <h3 className="font-semibold text-slate-900 dark:text-white">{a.title}</h3>
                  </div>
                  <p className="mt-1 whitespace-pre-line text-sm text-slate-600 dark:text-slate-300">{a.body}</p>
                  <p className="mt-2 text-xs text-slate-400">
                    {authorName(a.created_by)} · {new Date(a.created_at).toLocaleDateString()}
                  </p>
                </div>
                {canPost && (
                  <div className="flex shrink-0 gap-1">
                    <button
                      onClick={() => void togglePin(a)}
                      className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
                      aria-label={a.pinned ? 'Unpin announcement' : 'Pin announcement'}
                    >
                      {a.pinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
                    </button>
                    <button
                      onClick={() => void remove(a)}
                      className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950"
                      aria-label="Delete announcement"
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

      <Modal open={modalOpen} title="Post announcement" onClose={() => setModalOpen(false)}>
        <form onSubmit={save} className="space-y-4">
          <Field label="Title">
            <input
              className="input"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Term I opens on 5th January"
              required
            />
          </Field>
          <Field label="Message">
            <textarea
              className="input min-h-28"
              value={form.body}
              onChange={(e) => setForm({ ...form, body: e.target.value })}
              required
            />
          </Field>
          <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={form.pinned}
              onChange={(e) => setForm({ ...form, pinned: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500 dark:border-slate-600 dark:bg-slate-800"
            />
            Pin to the top of the board
          </label>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Posting...' : 'Post announcement'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
