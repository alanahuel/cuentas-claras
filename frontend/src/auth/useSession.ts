import { useCallback, useEffect, useRef, useState } from "react";
import { api, setSessionToken } from "../lib/api";
import { clearDrafts } from "../offline";
import type { Account } from "../app/ledger";

interface SessionCallbacks { onAuthenticated?: () => void; onEnded?: () => void }

/** Owns session restoration, authentication, expiry and logout; the ledger owns the account data. */
export function useSession(callbacks: SessionCallbacks = {}) {
  const [user, setUser] = useState<Account | null>(null);
  const [loading, setLoading] = useState(true);
  const latest = useRef(callbacks);
  useEffect(() => {
    latest.current = callbacks;
  });
  const generation = useRef(0);
  const signIn = useCallback((account: Account) => {
    ++generation.current;
    setSessionToken(account.csrf);
    setUser(account);
    latest.current.onAuthenticated?.();
  }, []);
  const endSession = useCallback(() => {
    ++generation.current;
    setSessionToken("");
    setUser(null);
    latest.current.onEnded?.();
  }, []);
  useEffect(() => {
    let active = true;
    const requestGeneration = generation.current;
    api<Account>("/me")
      .then((account) => {
        if (active && requestGeneration === generation.current) signIn(account);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    window.addEventListener("session-ended", endSession);
    return () => {
      active = false;
      window.removeEventListener("session-ended", endSession);
    };
  }, [signIn, endSession]);
  const signOut = useCallback(async (userId: string) => {
    await api("/logout", { method: "POST" });
    try {
      await clearDrafts(userId);
    } finally {
      endSession();
    }
  }, [endSession]);
  return { user, setUser: setUser as (user: Account) => void, loading, signIn, signOut, endSession };
}
