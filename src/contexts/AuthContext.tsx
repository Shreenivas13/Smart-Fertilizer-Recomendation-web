import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { getSupabaseClient, isSupabaseConfigured } from '../services/supabaseClient';
import type { Language, UserProfile } from '../types/domain';

interface RegisterPayload {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
  village: string;
  district: string;
  state: string;
  preferredLanguage: Language;
}

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  profile: UserProfile | null;
  loading: boolean;
  isSupabaseReady: boolean;
  signIn: (email: string, password: string, requireAdmin?: boolean) => Promise<UserProfile>;
  registerFarmer: (payload: RegisterPayload) => Promise<{ needsEmailConfirmation: boolean }>;
  sendPasswordReset: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const loadProfileForUser = useCallback(async (uid: string): Promise<UserProfile | null> => {
    const supabase = getSupabaseClient();
    if (!supabase) return null;
    const { data, error } = await supabase.from('profiles').select('*').eq('id', uid).maybeSingle();
    if (error) {
      throw new Error(error.message);
    }
    return (data as UserProfile | null) ?? null;
  }, []);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      setLoading(false);
      return;
    }

    let active = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      const currentSession = data.session;
      setSession(currentSession);
      setUser(currentSession?.user ?? null);
      if (currentSession?.user) {
        try {
          const prof = await loadProfileForUser(currentSession.user.id);
          if (active) setProfile(prof);
        } catch {
          if (active) setProfile(null);
        }
      }
      if (active) setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      if (nextSession?.user) {
        try {
          const prof = await loadProfileForUser(nextSession.user.id);
          setProfile(prof);
        } catch {
          setProfile(null);
        }
      } else {
        setProfile(null);
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [loadProfileForUser]);

  const signIn = useCallback(
    async (email: string, password: string, requireAdmin = false): Promise<UserProfile> => {
      const supabase = getSupabaseClient();
      if (!supabase) {
        throw new Error(
          'Live Supabase credentials are not configured in .env.local. Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
        );
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error || !data.user) {
        throw new Error(error?.message || 'Invalid email or password.');
      }

      let loadedProfile: UserProfile | null = null;
      try {
        loadedProfile = await loadProfileForUser(data.user.id);
      } catch (err) {
        await supabase.auth.signOut();
        const rawMsg = err instanceof Error ? err.message : '';
        if (rawMsg.includes('public.profiles') || rawMsg.includes('PGRST205')) {
          throw new Error(
            'Supabase database tables are not created yet (missing public.profiles). Run supabase/ALL_IN_ONE_SETUP.sql in your Supabase Dashboard SQL Editor, then sign in again.',
          );
        }
        throw err;
      }

      if (!loadedProfile) {
        await supabase.auth.signOut();
        throw new Error('User profile record not found. Contact administrator.');
      }

      if (requireAdmin && loadedProfile.role !== 'admin') {
        await supabase.auth.signOut();
        throw new Error('Access denied: this account does not hold administrator privileges.');
      }

      setSession(data.session);
      setUser(data.user);
      setProfile(loadedProfile);
      return loadedProfile;
    },
    [loadProfileForUser],
  );

  const registerFarmer = useCallback(async (payload: RegisterPayload) => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      throw new Error(
        'Live Supabase credentials are not configured in .env.local. Cannot create cloud account.',
      );
    }

    const { data, error } = await supabase.auth.signUp({
      email: payload.email.trim(),
      password: payload.password,
      options: {
        data: {
          full_name: payload.fullName.trim(),
          phone: payload.phone?.trim() || null,
          village: payload.village.trim(),
          district: payload.district.trim(),
          state: payload.state.trim() || 'Maharashtra',
          preferred_language: payload.preferredLanguage,
          // Role is strictly enforced as 'farmer' by PostgreSQL trigger handle_new_user()
        },
      },
    });

    if (error) {
      throw new Error(error.message);
    }

    return {
      needsEmailConfirmation: !data.session,
    };
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      throw new Error('Live Supabase credentials are not configured.');
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/login`,
    });
    if (error) throw new Error(error.message);
  }, []);

  const signOut = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
    setSession(null);
    setProfile(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (user) {
      const prof = await loadProfileForUser(user.id);
      setProfile(prof);
    }
  }, [loadProfileForUser, user]);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        loading,
        isSupabaseReady: isSupabaseConfigured,
        signIn,
        registerFarmer,
        sendPasswordReset,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
