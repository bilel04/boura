"use client";

import { getSession } from "next-auth/react";
import type { Session } from "next-auth";

// ── Types ─────────────────────────────────────────────────────────────────────

type UpdateFn = (data: Record<string, unknown>) => Promise<void>;

// ── Module-level state ────────────────────────────────────────────────────────

// Reference to NextAuth's update() — registered by <SessionSync> on mount
let _update: UpdateFn | null = null;
// Queued update data when update() wasn't yet registered at refresh time
let _pending: Record<string, unknown> | null = null;
// In-memory token cache: used between refresh and cookie update
let _memToken: { accessToken: string; expires: number } | null = null;

// Deduplication: concurrent getSession() calls share one promise
let _sessionPromise: Promise<Session | null> | null = null;
// Deduplication: concurrent refresh calls share one promise
let _refreshPromise: Promise<string | null> | null = null;

// ── Public API ────────────────────────────────────────────────────────────────

export function registerSessionUpdate(fn: UpdateFn) {
  _update = fn;
  if (_pending) {
    const data = _pending;
    _pending = null;
    fn(data)
      .then(() => { _memToken = null; })
      .catch(() => {});
  }
}

/** À appeler quand l'API a remplacé les jetons hors du renouvellement. */
export function forgetCachedToken() {
  _memToken = null;
  _pending = null;
  _sessionPromise = null;
}

export async function getAccessToken(): Promise<string | null> {
  // Memory cache: set during refresh when update() isn't registered yet
  if (_memToken && Date.now() < _memToken.expires - 30_000) {
    return _memToken.accessToken;
  }

  const session = await getSharedSession();
  if (!session) return null;

  // Token still valid (30 s buffer so it doesn't expire mid-request)
  if (Date.now() < session.accessTokenExpires - 30_000) {
    return session.accessToken;
  }

  // Expired — refresh once, shared across all concurrent callers
  _refreshPromise ??= doRefresh(session.refreshToken).finally(() => {
    _refreshPromise = null;
  });
  return _refreshPromise;
}

// ── Internals ─────────────────────────────────────────────────────────────────

function getSharedSession(): Promise<Session | null> {
  _sessionPromise ??= getSession().finally(() => {
    _sessionPromise = null;
  });
  return _sessionPromise;
}

async function doRefresh(refreshToken: string): Promise<string | null> {
  try {
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/auth/refresh`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
      },
    );

    if (!res.ok) throw new Error("refresh_failed");

    const data = (await res.json()) as {
      accessToken: string;
      refreshToken: string;
    };
    const expires = Date.now() + 15 * 60 * 1000;

    // Cache token in memory immediately so subsequent calls don't re-refresh
    _memToken = { accessToken: data.accessToken, expires };

    // Reset session cache so next getSharedSession() reads the fresh cookie
    _sessionPromise = null;

    const updateData = {
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
      accessTokenExpires: expires,
      error: undefined,
    };

    if (_update) {
      // update() persists new tokens to the NextAuth cookie immediately
      await _update(updateData);
      _memToken = null;
    } else {
      // update() not registered yet (React not mounted): queue and apply on mount
      _pending = updateData;
    }

    return data.accessToken;
  } catch {
    if (globalThis.window !== undefined) {
      const { signOut } = await import("next-auth/react");
      await signOut({ redirect: false });
      globalThis.window.location.href = "/login";
    }
    return null;
  }
}
