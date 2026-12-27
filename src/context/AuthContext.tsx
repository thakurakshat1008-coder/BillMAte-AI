import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  getCurrentAuthUser,
  requestLocalPasswordReset,
  signInLocalEmail,
  signOutLocal,
  signUpLocalEmail,
  subscribeAuthState,
  type AuthUser,
} from '../services/localAuthService';
import type { Business, SubscriptionRecord, UsageRecord, UserProfile } from '../types/models';
import {
  ensureUserProfile,
  getBusiness,
  getSubscription,
  getUsageRecord,
  listUserBusinesses,
} from '../services/storageService';

const ADMIN_EMAIL = 'itachivideo2030@gmail.com';

interface AuthContextValue {
  user: AuthUser | null;
  profile: UserProfile | null;
  business: Business | null;
  businesses: Business[];
  subscription: SubscriptionRecord | null;
  usage: UsageRecord | null;
  authReady: boolean;
  isAdmin: boolean;
  usingSupabase: boolean;
  refreshWorkspace: () => Promise<void>;
  signInEmail: (email: string, password: string) => Promise<void>;
  signUpEmail: (name: string, email: string, password: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  setActiveBusiness: (biz: Business) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mapSupabaseUser(sbUser: {
  id: string;
  email?: string;
  email_confirmed_at?: string | null;
  user_metadata?: Record<string, unknown>;
}): AuthUser {
  const meta = sbUser.user_metadata || {};
  const email = sbUser.email || '';
  return {
    uid: sbUser.id,
    email,
    displayName: String(meta.full_name || meta.name || email.split('@')[0] || 'User'),
    photoURL: typeof meta.avatar_url === 'string' ? meta.avatar_url : undefined,
    emailVerified: Boolean(sbUser.email_confirmed_at),
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [business, setBusiness] = useState<Business | null>(null);
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [subscription, setSubscription] = useState<SubscriptionRecord | null>(null);
  const [usage, setUsage] = useState<UsageRecord | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const loadWorkspaceForUser = useCallback(async (activeUser: AuthUser) => {
    try {
      const userProfile = await ensureUserProfile({
        uid: activeUser.uid,
        email: activeUser.email,
        displayName: activeUser.displayName,
        photoURL: activeUser.photoURL,
      });
      setProfile(userProfile);

      const list = await listUserBusinesses(activeUser.uid);
      setBusinesses(list);

      let activeBiz: Business | null = null;
      if (userProfile.defaultBusinessId) {
        activeBiz =
          list.find((b) => b.id === userProfile.defaultBusinessId) ||
          (await getBusiness(userProfile.defaultBusinessId));
      }
      if (!activeBiz && list.length > 0) activeBiz = list[0];
      setBusiness(activeBiz);

      if (activeBiz) {
        const [sub, useRec] = await Promise.all([
          getSubscription(activeBiz.id),
          getUsageRecord(activeBiz.id, activeBiz.ownerId),
        ]);
        setSubscription(sub);
        setUsage(useRec);
      } else {
        setSubscription(null);
        setUsage(null);
      }
    } catch (err) {
      console.error('Failed loading workspace:', err);
    }
  }, []);

  useEffect(() => {
    const clearWorkspace = () => {
      setProfile(null);
      setBusiness(null);
      setBusinesses([]);
      setSubscription(null);
      setUsage(null);
    };

    if (isSupabaseConfigured && supabase) {
      let active = true;
      supabase.auth.getSession().then(async ({ data }) => {
        if (!active) return;
        const mapped = data.session?.user ? mapSupabaseUser(data.session.user) : null;
        setUser(mapped);
        if (mapped) await loadWorkspaceForUser(mapped);
        else clearWorkspace();
        setAuthReady(true);
      });

      const { data: sub } = supabase.auth.onAuthStateChange(async (_event, session) => {
        if (!active) return;
        const mapped = session?.user ? mapSupabaseUser(session.user) : null;
        setUser(mapped);
        if (mapped) await loadWorkspaceForUser(mapped);
        else clearWorkspace();
        setAuthReady(true);
      });

      return () => {
        active = false;
        sub.subscription.unsubscribe();
      };
    }

    const unsub = subscribeAuthState(async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        await loadWorkspaceForUser(nextUser);
      } else {
        clearWorkspace();
      }
      setAuthReady(true);
    });
    return unsub;
  }, [loadWorkspaceForUser]);

  const refreshWorkspace = useCallback(async () => {
    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase.auth.getUser();
      if (data.user) {
        await loadWorkspaceForUser(mapSupabaseUser(data.user));
      }
      return;
    }
    const current = getCurrentAuthUser();
    if (current) {
      await loadWorkspaceForUser(current);
    }
  }, [loadWorkspaceForUser]);

  const signInEmail = useCallback(async (email: string, password: string) => {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) throw new Error(error.message);
      return;
    }
    await signInLocalEmail(email, password);
  }, []);

  const signUpEmail = useCallback(async (name: string, email: string, password: string) => {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { full_name: name.trim() },
        },
      });
      if (error) throw new Error(error.message);
      return;
    }
    await signUpLocalEmail(name, email, password);
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/login`,
      });
      if (error) throw new Error(error.message);
      return;
    }
    await requestLocalPasswordReset(email);
  }, []);

  const logout = useCallback(async () => {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.auth.signOut();
      if (error) throw new Error(error.message);
      return;
    }
    await signOutLocal();
  }, []);

  const isAdmin = Boolean(
    user?.email &&
      user.email.toLowerCase() === ADMIN_EMAIL &&
      (!isSupabaseConfigured || user.emailVerified)
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        business,
        businesses,
        subscription,
        usage,
        authReady,
        isAdmin,
        usingSupabase: isSupabaseConfigured,
        refreshWorkspace,
        signInEmail,
        signUpEmail,
        resetPassword,
        logout,
        setActiveBusiness: setBusiness,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
