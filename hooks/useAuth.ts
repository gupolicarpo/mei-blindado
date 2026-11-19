import { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import type { Session, User } from '@supabase/supabase-js';
import {
  supabase,
  supabaseAuthCodeVerifierKey,
  supabaseAuthStorageKey,
  supabaseConfigured,
  Profile,
} from '../lib/supabase';
import { getApiEndpoint } from '../services/apiBaseUrl';

const NATIVE_REDIRECT_URL = 'meiapp://login-callback';

export const useAuth = () => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const handledCallbackUrlsRef = useRef<Set<string>>(new Set());
  const exchangingCodeRef = useRef(false);
  const profileFetchInFlightRef = useRef<string | null>(null);
  const manualSignOutRef = useRef(false);

  const getPkceSnapshot = () => {
    try {
      const raw = supabaseAuthCodeVerifierKey
        ? window.localStorage.getItem(supabaseAuthCodeVerifierKey)
        : null;
      const [codeVerifier, redirectType] = (raw ?? '').split('/');

      return {
        storageKey: supabaseAuthStorageKey,
        verifierKey: supabaseAuthCodeVerifierKey,
        hasVerifier: Boolean(codeVerifier),
        verifierLength: codeVerifier?.length ?? 0,
        redirectType: redirectType ?? null,
      };
    } catch (error) {
      return {
        storageKey: supabaseAuthStorageKey,
        verifierKey: supabaseAuthCodeVerifierKey,
        storageReadError: error instanceof Error ? error.message : String(error),
      };
    }
  };

  const logAuth = (message: string, extra?: unknown) => {
    if (extra === undefined) {
      console.log(`[AUTH] ${message}`);
      return;
    }

    if (typeof extra === 'string') {
      console.log(`[AUTH] ${message} ${extra}`);
      return;
    }

    try {
      console.log(`[AUTH] ${message} ${JSON.stringify(extra)}`);
    } catch {
      console.log(`[AUTH] ${message}`, extra);
    }
  };

  const clearStoredAuthState = () => {
    const keys = [
      supabaseAuthStorageKey,
      supabaseAuthCodeVerifierKey,
      supabaseAuthStorageKey ? `${supabaseAuthStorageKey}-user` : '',
    ].filter(Boolean);

    for (const key of keys) {
      try {
        window.localStorage.removeItem(key);
      } catch (error) {
        logAuth('clearStoredAuthState error', {
          key,
          message: error instanceof Error ? error.message : String(error),
        });
      }
    }

    logAuth('clearStoredAuthState', { keys });
  };

  const fetchProfile = async (userId: string) => {
    if (!supabaseConfigured) return;
    if (profileFetchInFlightRef.current === userId) {
      logAuth('fetchProfile skipped duplicate', { userId });
      return;
    }

    profileFetchInFlightRef.current = userId;
    logAuth('fetchProfile start', { userId });

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (error) {
        logAuth('fetchProfile error', { userId, message: error.message, code: error.code ?? null });
        return;
      }

      logAuth('fetchProfile success', { userId, hasProfile: Boolean(data) });
      if (data) setProfile(data as Profile);
    } finally {
      if (profileFetchInFlightRef.current === userId) {
        profileFetchInFlightRef.current = null;
      }
    }
  };

  useEffect(() => {
    if (!supabaseConfigured) {
      setLoading(false);
      return;
    }

    let isMounted = true;

    logAuth('useAuth init', {
      isNative: Capacitor.isNativePlatform(),
      pkce: getPkceSnapshot(),
    });

    const applySession = async (session: Session | null, shouldRefreshProfile: boolean) => {
      if (!isMounted) return;

      logAuth('applySession start', {
        hasUser: Boolean(session?.user),
        userId: session?.user?.id ?? null,
        shouldRefreshProfile,
        hasRefreshToken: Boolean(session?.refresh_token),
        expiresAt: session?.expires_at ?? null,
      });

      if (!session?.user) {
        setUser(null);
        setProfile(null);
        setLoading(false);
        logAuth('applySession cleared');
        return;
      }

      setUser(session.user);
      setAuthError(null);
      if (isMounted) setLoading(false);

      if (shouldRefreshProfile) {
        void fetchProfile(session.user.id);
      }

      logAuth('applySession finish', {
        userId: session.user.id,
        shouldRefreshProfile,
      });
    };

    const handleAuthCallback = async (url?: string | null) => {
      if (!url || !url.startsWith(NATIVE_REDIRECT_URL)) return false;
      if (handledCallbackUrlsRef.current.has(url) || exchangingCodeRef.current) return true;

      handledCallbackUrlsRef.current.add(url);
      exchangingCodeRef.current = true;

      logAuth('handleAuthCallback start', {
        url,
        pkce: getPkceSnapshot(),
      });

      if (isMounted) {
        setLoading(true);
        setAuthError(null);
      }

      try {
        const parsedUrl = new URL(url);
        const providerError =
          parsedUrl.searchParams.get('error_description') ??
          parsedUrl.searchParams.get('error');

        if (providerError) {
          if (isMounted) {
            setAuthError(providerError);
            setLoading(false);
          }
          return true;
        }

        const code = parsedUrl.searchParams.get('code');
        if (!code) {
          logAuth('callback arrived without code', {
            url,
            search: parsedUrl.search,
            hash: parsedUrl.hash,
          });
          if (isMounted) {
            setAuthError('O Google voltou sem o codigo de autenticacao.');
            setLoading(false);
          }
          return true;
        }

        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) {
          console.error('[AUTH] exchangeCodeForSession error:', error.message);
          logAuth('exchangeCodeForSession failed', {
            message: error.message,
            url,
            pkce: getPkceSnapshot(),
          });
          if (isMounted) {
            setAuthError(`Falha no login com Google: ${error.message}`);
            setLoading(false);
          }
          return true;
        }

        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (sessionError) {
          console.error('[AUTH] getSession after exchange error:', sessionError.message);
          logAuth('getSession after exchange failed', {
            message: sessionError.message,
            pkce: getPkceSnapshot(),
          });
          if (isMounted) {
            setAuthError(`Sessao criada, mas nao foi possivel carregar: ${sessionError.message}`);
            setLoading(false);
          }
          return true;
        }

        logAuth('handleAuthCallback success', {
          userId: session?.user?.id ?? null,
          hasRefreshToken: Boolean(session?.refresh_token),
          expiresAt: session?.expires_at ?? null,
          pkce: getPkceSnapshot(),
        });
        await applySession(session, true);
        return true;
      } finally {
        exchangingCodeRef.current = false;
        logAuth('handleAuthCallback finish', {
          pkce: getPkceSnapshot(),
        });
        await Browser.close().catch(() => {});
      }
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      logAuth(`onAuthStateChange ${event}`, {
        hasUser: Boolean(session?.user),
        userId: session?.user?.id ?? null,
        pkce: getPkceSnapshot(),
      });

      if (event === 'SIGNED_OUT') {
        if (manualSignOutRef.current) {
          logAuth('SIGNED_OUT accepted manual logout');
          manualSignOutRef.current = false;
          clearStoredAuthState();
          await applySession(null, false);
          return;
        }

        const {
          data: { session: currentSession },
          error: currentSessionError,
        } = await supabase.auth.getSession();

        logAuth('SIGNED_OUT verification', {
          hasSessionAfterEvent: Boolean(currentSession?.user),
          userId: currentSession?.user?.id ?? null,
          hasRefreshToken: Boolean(currentSession?.refresh_token),
          expiresAt: currentSession?.expires_at ?? null,
          error: currentSessionError?.message ?? null,
        });

        if (currentSession?.user) {
          await applySession(currentSession, true);
          return;
        }

        await applySession(null, false);
        return;
      }

      if (event === 'TOKEN_REFRESHED' && session?.user) {
        await applySession(session, false);
        return;
      }

      if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION' || event === 'USER_UPDATED') {
        await applySession(session, true);
      }
    });

    const appUrlListenerPromise = CapApp.addListener('appUrlOpen', async ({ url }) => {
      logAuth('appUrlOpen', { url, pkce: getPkceSnapshot() });
      await handleAuthCallback(url);
    });

    const pauseListenerPromise = CapApp.addListener('pause', () => {
      logAuth('app pause', { pkce: getPkceSnapshot() });
    });

    const resumeListenerPromise = CapApp.addListener('resume', () => {
      logAuth('app resume', { pkce: getPkceSnapshot() });
      void (async () => {
        const {
          data: { session: resumedSession },
          error: resumedSessionError,
        } = await supabase.auth.getSession();

        logAuth('resume session check', {
          hasSession: Boolean(resumedSession?.user),
          userId: resumedSession?.user?.id ?? null,
          hasRefreshToken: Boolean(resumedSession?.refresh_token),
          expiresAt: resumedSession?.expires_at ?? null,
          error: resumedSessionError?.message ?? null,
        });
      })();
    });

    void (async () => {
      const launchData = await CapApp.getLaunchUrl().catch(() => undefined);
      logAuth('getLaunchUrl', { launchUrl: launchData?.url ?? null, pkce: getPkceSnapshot() });
      const handledLaunchUrl = await handleAuthCallback(launchData?.url);

      if (!handledLaunchUrl) {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        await applySession(session, true);
      }
    })();

    return () => {
      isMounted = false;
      subscription.unsubscribe();
      appUrlListenerPromise.then((listener) => listener.remove());
      pauseListenerPromise.then((listener) => listener.remove());
      resumeListenerPromise.then((listener) => listener.remove());
    };
  }, []);

  const signInWithGoogle = async () => {
    if (!supabaseConfigured) return;

    setAuthError(null);

    if (Capacitor.isNativePlatform()) {
      clearStoredAuthState();

      logAuth('signInWithGoogle native start', {
        pkceBefore: getPkceSnapshot(),
      });

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: NATIVE_REDIRECT_URL,
          skipBrowserRedirect: true,
        },
      });

      if (error) {
        setAuthError(`Erro ao iniciar login com Google: ${error.message}`);
        console.error('[AUTH] signInWithOAuth error:', error.message);
        logAuth('signInWithOAuth failed', {
          message: error.message,
          pkceAfter: getPkceSnapshot(),
        });
        return;
      }

      logAuth('signInWithGoogle native url ready', {
        hasUrl: Boolean(data?.url),
        pkceAfter: getPkceSnapshot(),
      });

      if (data?.url) await Browser.open({ url: data.url });
      return;
    }

    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}${window.location.pathname}`,
      },
    });
  };

  const signOut = async () => {
    if (!supabaseConfigured) return;

    manualSignOutRef.current = true;
    clearStoredAuthState();
    setUser(null);
    setProfile(null);
    setLoading(false);

    const { error } = await supabase.auth.signOut({ scope: 'local' });

    if (error) {
      manualSignOutRef.current = false;
      logAuth('signOut error', { message: error.message });
      return;
    }

    logAuth('signOut success');
  };

  const deleteAccount = async () => {
    if (!supabaseConfigured) {
      return { success: false, error: 'Supabase nao configurado.' };
    }

    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError || !session?.access_token) {
      const message = sessionError?.message ?? 'Sessao expirada.';
      logAuth('deleteAccount session error', { message });
      return { success: false, error: message };
    }

    try {
      const response = await fetch(getApiEndpoint('/api/delete-account'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({}),
      });

      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        const message = payload?.error || 'Nao foi possivel excluir a conta.';
        logAuth('deleteAccount failed', { message, status: response.status });
        return { success: false, error: message };
      }

      clearStoredAuthState();
      setUser(null);
      setProfile(null);
      setLoading(false);
      setAuthError(null);
      await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
      logAuth('deleteAccount success');
      return { success: true };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Nao foi possivel excluir a conta.';
      logAuth('deleteAccount exception', { message });
      return { success: false, error: message };
    }
  };

  const refreshProfile = async () => {
    if (user && supabaseConfigured) await fetchProfile(user.id);
  };

  const syncProStatus = async (nextIsPro: boolean) => {
    if (!user || !supabaseConfigured) {
      return { success: false, error: 'Sessao indisponivel.' };
    }

    const updates = {
      is_pro: nextIsPro,
      pro_activated_at: nextIsPro ? new Date().toISOString() : null,
    };

    const { error } = await supabase.from('profiles').update(updates).eq('id', user.id);

    if (error) {
      logAuth('syncProStatus error', { nextIsPro, message: error.message });
      return { success: false, error: error.message };
    }

    setProfile((currentProfile) =>
      currentProfile
        ? {
            ...currentProfile,
            ...updates,
          }
        : currentProfile
    );

    logAuth('syncProStatus success', { nextIsPro, userId: user.id });
    return { success: true };
  };

  return {
    user,
    profile,
    isPro: profile?.is_pro ?? false,
    loading,
    authError,
    configured: supabaseConfigured,
    signInWithGoogle,
    signOut,
    deleteAccount,
    refreshProfile,
    syncProStatus,
  };
};
