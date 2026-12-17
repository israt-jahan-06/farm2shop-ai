import { useCallback, useEffect, useRef, useState } from 'react';
import type { Session, SupabaseClient, User } from '@supabase/supabase-js';
import {
  Language,
  SignInInput,
  SignUpInput,
  UserProfile,
  UserRole,
} from '../types';
import {
  formatAuthError,
  getEmailConfirmationNotice,
  getMissingConfigError,
  getRoleMismatchError,
} from './authErrors';
import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';

export type AuthStatus = 'loading' | 'unauthenticated' | 'authenticated';

export type AuthActionResult = {
  ok: boolean;
  needsEmailConfirmation?: boolean;
  error?: string;
};

export type PhoneOtpAuthInput = {
  authEmail: string;
  authPassword: string;
  phone: string;
  fullName: string;
  locationArea?: string;
  shopName?: string;
  vehicleInfo?: string;
};

type ProfileRow = {
  id: string;
  role: string;
  email: string;
  full_name: string;
  phone: string | null;
  location_area: string | null;
  shop_name: string | null;
  vehicle_info: string | null;
};

function isValidRole(value: unknown): value is UserRole {
  return value === 'farmer' || value === 'buyer' || value === 'rider';
}

function profileFromRow(row: ProfileRow): UserProfile | null {
  if (!isValidRole(row.role)) return null;
  return {
    id: row.id,
    role: row.role,
    email: row.email,
    fullName: row.full_name,
    phone: row.phone,
    locationArea: row.location_area,
    shopName: row.shop_name,
    vehicleInfo: row.vehicle_info,
  };
}

function profileFromUserMetadata(user: User): UserProfile | null {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const rawRole = meta.role;
  if (!isValidRole(rawRole)) return null;

  return {
    id: user.id,
    role: rawRole,
    email: user.email ?? '',
    fullName: typeof meta.full_name === 'string' ? meta.full_name : '',
    phone: typeof meta.phone === 'string' ? meta.phone : null,
    locationArea: typeof meta.location_area === 'string' ? meta.location_area : null,
    shopName: typeof meta.shop_name === 'string' ? meta.shop_name : null,
    vehicleInfo: typeof meta.vehicle_info === 'string' ? meta.vehicle_info : null,
  };
}

async function resolveAndVerifyProfile(
  client: SupabaseClient,
  user: User,
  expectedRole: UserRole
): Promise<{ profile: UserProfile | null; mismatchRole: UserRole | null }> {
  const { data, error } = await client
    .from('profiles')
    .select('id, role, email, full_name, phone, location_area, shop_name, vehicle_info')
    .eq('id', user.id)
    .maybeSingle();

  if (!error && data) {
    const parsed = profileFromRow(data as ProfileRow);
    if (parsed) {
      if (parsed.role !== expectedRole) {
        return { profile: null, mismatchRole: parsed.role };
      }
      return { profile: parsed, mismatchRole: null };
    }
  }

  const metaProfile = profileFromUserMetadata(user);
  if (metaProfile) {
    if (metaProfile.role !== expectedRole) {
      return { profile: null, mismatchRole: metaProfile.role };
    }

    // Best-effort sync to public.profiles when the row does not exist yet
    if (!error && !data) {
      await client.from('profiles').upsert(
        {
          id: user.id,
          role: metaProfile.role,
          email: metaProfile.email,
          full_name: metaProfile.fullName,
          phone: metaProfile.phone ?? null,
          location_area: metaProfile.locationArea ?? null,
          shop_name: metaProfile.shopName ?? null,
          vehicle_info: metaProfile.vehicleInfo ?? null,
        },
        { onConflict: 'id' }
      );
    }

    return { profile: metaProfile, mismatchRole: null };
  }

  // Fallback if user has no role metadata and no profile row yet
  return {
    profile: {
      id: user.id,
      role: expectedRole,
      email: user.email ?? '',
      fullName: '',
    },
    mismatchRole: null,
  };
}

export function useRoleAuth(role: UserRole, lang: Language) {
  const configured = isSupabaseConfigured();
  const [status, setStatus] = useState<AuthStatus>(
    configured ? 'loading' : 'unauthenticated'
  );
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const langRef = useRef<Language>(lang);
  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  const applySession = useCallback(
    async (client: SupabaseClient, nextSession: Session | null) => {
      if (!nextSession?.user) {
        setSession(null);
        setProfile(null);
        setStatus('unauthenticated');
        return;
      }

      const { profile: resolved, mismatchRole } = await resolveAndVerifyProfile(
        client,
        nextSession.user,
        role
      );

      if (mismatchRole) {
        await client.auth.signOut();
        setSession(null);
        setProfile(null);
        setStatus('unauthenticated');
        setError(getRoleMismatchError(mismatchRole, role, langRef.current));
        return;
      }

      setSession(nextSession);
      setProfile(resolved);
      setStatus('authenticated');
    },
    [role]
  );

  useEffect(() => {
    const client = getSupabaseClient(role);
    if (!client) {
      return;
    }

    let mounted = true;

    void client.auth
      .getSession()
      .then(async ({ data, error: sessionError }) => {
        if (!mounted) return;
        if (sessionError) {
          setSession(null);
          setProfile(null);
          setStatus('unauthenticated');
          return;
        }
        await applySession(client, data.session);
      })
      .catch(() => {
        if (!mounted) return;
        setSession(null);
        setProfile(null);
        setStatus('unauthenticated');
      });

    const { data: subscription } = client.auth.onAuthStateChange(
      (_event, nextSession) => {
        if (!mounted) return;
        void applySession(client, nextSession);
      }
    );

    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
    };
  }, [applySession, role]);

  const clearFeedback = useCallback(() => {
    setError(null);
    setNotice(null);
  }, []);

  const signIn = useCallback(
    async ({ email, password }: SignInInput): Promise<AuthActionResult> => {
      setError(null);
      setNotice(null);

      const client = getSupabaseClient(role);
      if (!client) {
        const msg = getMissingConfigError(langRef.current);
        setError(msg);
        return { ok: false, error: msg };
      }

      const normalizedEmail = email.trim().toLowerCase();
      if (!normalizedEmail || !normalizedEmail.includes('@')) {
        const msg = formatAuthError('invalid format', langRef.current);
        setError(msg);
        return { ok: false, error: msg };
      }
      if (!password || password.length < 6) {
        const msg = formatAuthError('password should be at least 6', langRef.current);
        setError(msg);
        return { ok: false, error: msg };
      }

      setSubmitting(true);
      try {
        const { data, error: signInError } = await client.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });

        if (signInError || !data.user || !data.session) {
          const msg = formatAuthError(signInError?.message, langRef.current);
          setError(msg);
          return { ok: false, error: msg };
        }

        const { profile: resolved, mismatchRole } = await resolveAndVerifyProfile(
          client,
          data.user,
          role
        );

        if (mismatchRole) {
          await client.auth.signOut();
          const msg = getRoleMismatchError(mismatchRole, role, langRef.current);
          setError(msg);
          setSession(null);
          setProfile(null);
          setStatus('unauthenticated');
          return { ok: false, error: msg };
        }

        setSession(data.session);
        setProfile(resolved);
        setStatus('authenticated');
        return { ok: true };
      } catch (err) {
        const msg = formatAuthError(
          err instanceof Error ? err.message : undefined,
          langRef.current
        );
        setError(msg);
        return { ok: false, error: msg };
      } finally {
        setSubmitting(false);
      }
    },
    [role]
  );

  const signUp = useCallback(
    async ({
      email,
      password,
      fullName,
      phone,
      locationArea,
      shopName,
      vehicleInfo,
    }: SignUpInput): Promise<AuthActionResult> => {
      setError(null);
      setNotice(null);

      const client = getSupabaseClient(role);
      if (!client) {
        const msg = getMissingConfigError(langRef.current);
        setError(msg);
        return { ok: false, error: msg };
      }

      const normalizedEmail = email.trim().toLowerCase();
      const cleanedName = fullName.trim();
      const cleanedPhone = phone?.trim() || undefined;
      const cleanedLocation = locationArea?.trim() || undefined;
      const cleanedShop = shopName?.trim() || undefined;
      const cleanedVehicle = vehicleInfo?.trim() || undefined;

      if (!normalizedEmail || !normalizedEmail.includes('@')) {
        const msg = formatAuthError('invalid format', langRef.current);
        setError(msg);
        return { ok: false, error: msg };
      }
      if (!password || password.length < 6) {
        const msg = formatAuthError('password should be at least 6', langRef.current);
        setError(msg);
        return { ok: false, error: msg };
      }

      setSubmitting(true);
      try {
        const { data, error: signUpError } = await client.auth.signUp({
          email: normalizedEmail,
          password,
          options: {
            data: {
              role,
              full_name: cleanedName,
              phone: cleanedPhone ?? null,
              location_area: cleanedLocation ?? null,
              shop_name: cleanedShop ?? null,
              vehicle_info: cleanedVehicle ?? null,
            },
          },
        });

        if (signUpError) {
          const msg = formatAuthError(signUpError.message, langRef.current);
          setError(msg);
          return { ok: false, error: msg };
        }

        // Supabase returns empty identities array when email already exists with confirmation enabled
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          const msg = formatAuthError('User already registered', langRef.current);
          setError(msg);
          return { ok: false, error: msg };
        }

        if (data.session && data.user) {
          const newProfile: UserProfile = {
            id: data.user.id,
            role,
            email: normalizedEmail,
            fullName: cleanedName,
            phone: cleanedPhone ?? null,
            locationArea: cleanedLocation ?? null,
            shopName: cleanedShop ?? null,
            vehicleInfo: cleanedVehicle ?? null,
          };

          // Best-effort upsert in case trigger wasn't installed yet
          await client.from('profiles').upsert(
            {
              id: newProfile.id,
              role: newProfile.role,
              email: newProfile.email,
              full_name: newProfile.fullName,
              phone: newProfile.phone ?? null,
              location_area: newProfile.locationArea ?? null,
              shop_name: newProfile.shopName ?? null,
              vehicle_info: newProfile.vehicleInfo ?? null,
            },
            { onConflict: 'id' }
          );

          setSession(data.session);
          setProfile(newProfile);
          setStatus('authenticated');
          return { ok: true, needsEmailConfirmation: false };
        }

        // Email confirmation is enabled on the Supabase project
        setNotice(getEmailConfirmationNotice(normalizedEmail, langRef.current));
        return { ok: true, needsEmailConfirmation: true };
      } catch (err) {
        const msg = formatAuthError(
          err instanceof Error ? err.message : undefined,
          langRef.current
        );
        setError(msg);
        return { ok: false, error: msg };
      } finally {
        setSubmitting(false);
      }
    },
    [role]
  );

  const completePhoneOtpAuth = useCallback(
    async ({
      authEmail,
      authPassword,
      phone,
      fullName,
      locationArea,
      shopName,
      vehicleInfo,
    }: PhoneOtpAuthInput): Promise<AuthActionResult> => {
      setError(null);
      setNotice(null);

      const client = getSupabaseClient(role);
      if (!client) {
        const msg = getMissingConfigError(langRef.current);
        setError(msg);
        return { ok: false, error: msg };
      }

      const normalizedEmail = authEmail.trim().toLowerCase();
      const cleanedName = fullName.trim();
      const cleanedPhone = phone.trim();
      const cleanedLocation = locationArea?.trim() || undefined;
      const cleanedShop = shopName?.trim() || undefined;
      const cleanedVehicle = vehicleInfo?.trim() || undefined;

      setSubmitting(true);
      try {
        let activeSession: Session | null = null;
        let activeUser: User | null = null;

        const signInAttempt = await client.auth.signInWithPassword({
          email: normalizedEmail,
          password: authPassword,
        });

        if (!signInAttempt.error && signInAttempt.data.user && signInAttempt.data.session) {
          activeSession = signInAttempt.data.session;
          activeUser = signInAttempt.data.user;
        } else {
          const signUpAttempt = await client.auth.signUp({
            email: normalizedEmail,
            password: authPassword,
            options: {
              data: {
                role,
                full_name: cleanedName,
                phone: cleanedPhone,
                location_area: cleanedLocation ?? null,
                shop_name: cleanedShop ?? null,
                vehicle_info: cleanedVehicle ?? null,
              },
            },
          });

          if (signUpAttempt.error) {
            const msg = formatAuthError(signUpAttempt.error.message, langRef.current);
            setError(msg);
            return { ok: false, error: msg };
          }

          activeSession = signUpAttempt.data.session;
          activeUser = signUpAttempt.data.user;
        }

        if (!activeUser || !activeSession) {
          setNotice(getEmailConfirmationNotice(normalizedEmail, langRef.current));
          return { ok: true, needsEmailConfirmation: true };
        }

        const { mismatchRole } = await resolveAndVerifyProfile(
          client,
          activeUser,
          role
        );

        if (mismatchRole) {
          await client.auth.signOut();
          const msg = getRoleMismatchError(mismatchRole, role, langRef.current);
          setError(msg);
          setSession(null);
          setProfile(null);
          setStatus('unauthenticated');
          return { ok: false, error: msg };
        }

        const resolvedProfile: UserProfile = {
          id: activeUser.id,
          role,
          email: normalizedEmail,
          fullName: cleanedName,
          phone: cleanedPhone,
          locationArea: cleanedLocation ?? null,
          shopName: cleanedShop ?? null,
          vehicleInfo: cleanedVehicle ?? null,
        };

        await client.from('profiles').upsert(
          {
            id: resolvedProfile.id,
            role: resolvedProfile.role,
            email: resolvedProfile.email,
            full_name: resolvedProfile.fullName,
            phone: resolvedProfile.phone ?? null,
            location_area: resolvedProfile.locationArea ?? null,
            shop_name: resolvedProfile.shopName ?? null,
            vehicle_info: resolvedProfile.vehicleInfo ?? null,
          },
          { onConflict: 'id' }
        );

        setSession(activeSession);
        setProfile(resolvedProfile);
        setStatus('authenticated');
        return { ok: true };
      } catch (err) {
        const msg = formatAuthError(
          err instanceof Error ? err.message : undefined,
          langRef.current
        );
        setError(msg);
        return { ok: false, error: msg };
      } finally {
        setSubmitting(false);
      }
    },
    [role]
  );

  const signOut = useCallback(async () => {
    setError(null);
    setNotice(null);
    const client = getSupabaseClient(role);
    if (client) {
      await client.auth.signOut();
    }
    setSession(null);
    setProfile(null);
    setStatus('unauthenticated');
  }, [role]);

  return {
    status,
    session,
    user: session?.user ?? null,
    profile,
    isConfigured: configured,
    submitting,
    error,
    notice,
    signIn,
    signUp,
    completePhoneOtpAuth,
    signOut,
    clearFeedback,
  };
}
