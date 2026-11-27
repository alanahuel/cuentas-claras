import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api, errorMessage } from "../lib/api";
import { currentPeriod, inPeriod, type Period } from "../lib/period";
import { drafts, removeDraft } from "../offline";
import { useOnlineStatus } from "../hooks/useOnlineStatus";
import type { EditorInitial, Invoice } from "../invoices/types";

export interface Account { id: string; name: string; email: string; csrf: string; profile: Record<string, unknown> }
export type StoredInvoice = Invoice & { id: string; total: number; base: number; vat: number };
export interface UnattachedDocument { id: string; name: string; [key: string]: unknown }
/** The summary endpoint carries many derived figures; screens read the ones they need. */
export interface Summary { year: number; quarter: number; pending: number; [key: string]: unknown }
type Draft = Awaited<ReturnType<typeof drafts>>[number];

interface LedgerValue {
  user: Account;
  setUser: (user: Account) => void;
  period: Period;
  setPeriod: (period: Period) => void;
  invoices: StoredInvoice[];
  periodInvoices: StoredInvoice[];
  unattached: UnattachedDocument[];
  summary: Summary | null;
  /** The summary only when it matches the selected period (avoids flashing stale figures). */
  periodSummary: Summary | null;
  reload: () => Promise<void>;
  error: string;
  setError: (message: string) => void;
  online: boolean;
  queue: Draft[];
  syncing: boolean;
  syncDrafts: () => Promise<void>;
  refreshDrafts: () => Promise<void>;
  editor: EditorInitial | null;
  openEditor: (initial?: EditorInitial) => void;
  closeEditor: () => void;
  notice: string;
  notify: (message: string) => void;
  /** Ends the session locally, e.g. after the account is deleted. */
  endSession: () => void;
}

const LedgerContext = createContext<LedgerValue | null>(null);

export function useLedger(): LedgerValue {
  const value = useContext(LedgerContext);
  if (!value) throw new Error("useLedger must be used inside LedgerProvider");
  return value;
}

/** Everything the signed-in screens share: period, records, summary, offline drafts and the editor. */
export function LedgerProvider({ user, setUser, endSession, children }: { user: Account; setUser: (user: Account) => void; endSession: () => void; children: ReactNode }) {
  const online = useOnlineStatus();
  const [period, setPeriod] = useState<Period>(currentPeriod);
  const [invoices, setInvoices] = useState<StoredInvoice[]>([]);
  const [unattached, setUnattached] = useState<UnattachedDocument[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState("");
  const [queue, setQueue] = useState<Draft[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [editor, setEditor] = useState<EditorInitial | null>(null);
  const [notice, setNotice] = useState("");
  const sequence = useRef(0);

  const reload = useCallback(async () => {
    const current = ++sequence.current;
    setError("");
    try {
      const [rows, totals, documents] = await Promise.all([
        api<StoredInvoice[]>("/invoices"),
        api<Summary>(`/summary?year=${period.year}&quarter=${period.quarter}`),
        api<UnattachedDocument[]>("/documents"),
      ]);
      if (current !== sequence.current) return;
      setInvoices(rows);
      setSummary(totals);
      setUnattached(documents);
    } catch (e) {
      if (current === sequence.current) setError(errorMessage(e));
    }
  }, [period.year, period.quarter]);

  const refreshDrafts = useCallback(async () => {
    try {
      setQueue(await drafts(user.id));
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [user.id]);

  useEffect(() => {
    // Data comes from the server: refetch when the period or connectivity changes.
    reload();
    refreshDrafts();
  }, [reload, refreshDrafts, online]);

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(""), 6000);
    return () => clearTimeout(id);
  }, [notice]);

  const syncDrafts = useCallback(async () => {
    setSyncing(true);
    setError("");
    try {
      for (const item of queue) {
        // Drafts stored by older versions may still carry a review action.
        const { review_action: _legacy, ...payload } = item.payload as Invoice & { review_action?: string };
        await api("/invoices", { method: "POST", body: JSON.stringify(payload) });
        await removeDraft(item.key);
      }
      await refreshDrafts();
      await reload();
      setNotice("Borradores sincronizados. Ya puedes revisarlos.");
    } catch (e) {
      setError(errorMessage(e));
      await refreshDrafts();
    } finally {
      setSyncing(false);
    }
  }, [queue, refreshDrafts, reload]);

  const value = useMemo<LedgerValue>(() => {
    const periodInvoices = invoices.filter((i) => inPeriod(i.date, period));
    const periodSummary = summary && summary.year === period.year && summary.quarter === period.quarter ? summary : null;
    return {
      user, setUser, period, setPeriod, invoices, periodInvoices, unattached, summary, periodSummary,
      reload, error, setError, online, queue, syncing, syncDrafts, refreshDrafts,
      editor,
      openEditor: (initial = {}) => setEditor(initial),
      closeEditor: () => setEditor(null),
      notice, notify: setNotice, endSession,
    };
  }, [user, setUser, endSession, period, invoices, unattached, summary, reload, error, online, queue, syncing, syncDrafts, refreshDrafts, editor, notice]);

  return <LedgerContext.Provider value={value}>{children}</LedgerContext.Provider>;
}
