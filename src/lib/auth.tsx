import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type { ReactNode } from 'react';
import { supabase } from './supabase';
import type { Profile, School } from './supabase';

interface AuthState {
  loading: boolean;
  profile: Profile | null;
  school: School | null;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUpSchool: (
    email: string,
    password: string,
    fullName: string,
    schoolName: string,
    country: string,
    currency: string
  ) => Promise<string | null>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [school, setSchool] = useState<School | null>(null);

  const loadContext = useCallback(async (userId: string) => {
    const { data: p, error: pErr } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();
    if (pErr || !p) {
      setProfile(null);
      setSchool(null);
      return;
    }
    setProfile(p);
    if (p.school_id) {
      const { data: s } = await supabase.from('schools').select('*').eq('id', p.school_id).maybeSingle();
      setSchool(s ?? null);
    } else {
      setSchool(null);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      if (data.session?.user) {
        loadContext(data.session.user.id).finally(() => setLoading(false));
      } else {
        setLoading(false);
      }
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session) {
        setProfile(null);
        setSchool(null);
        return;
      }
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        (async () => {
          await loadContext(session.user.id);
        })();
      }
    });
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [loadContext]);

  const signIn = async (email: string, password: string): Promise<string | null> => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return error.message;
    await loadContext(data.user.id);
    return null;
  };

  const signUpSchool = async (
    email: string,
    password: string,
    fullName: string,
    schoolName: string,
    country: string,
    currency: string
  ): Promise<string | null> => {
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) return error.message;
    if (!data.user) return 'Sign-up succeeded but no user was returned. Please try again.';

    const { data: school, error: schoolErr } = await supabase
      .from('schools')
      .insert({ name: schoolName, country, currency, plan: 'trial' })
      .select()
      .single();
    if (schoolErr) return `Could not create the school: ${schoolErr.message}`;

    const { error: profileErr } = await supabase.from('profiles').upsert({
      id: data.user.id,
      school_id: school.id,
      full_name: fullName,
      role: 'school_owner',
    });
    if (profileErr) return `School created, but profile setup failed: ${profileErr.message}`;

    await loadContext(data.user.id);
    return null;
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setProfile(null);
    setSchool(null);
  };

  return (
    <AuthContext.Provider value={{ loading, profile, school, signIn, signUpSchool, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
