"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Where a queued submission is in its lifecycle. */
export type SubmitState = "idle" | "submitting" | "queued" | "failed" | "sent";

export type OfflineFormDraft<T> = {
  formState: T;
  setFormState: (data: T) => void;
  hasDraft: boolean;
  restoreDraft: () => T | null;
  clearDraft: () => void;
  isOffline: boolean;
  /** Current submission state, for rendering offline and retry affordances. */
  submitState: SubmitState;
  /** The error from the last failed attempt, if any. */
  submitError: string | null;
  /** How many attempts have been made on the queued payload. */
  attempts: number;
  /**
   * Submits through the queue. Offline or on failure, the payload is held and
   * `submitState` reports why; it is retried automatically on reconnect.
   */
  submit: (submitter: (data: T) => Promise<void>, data?: T) => Promise<boolean>;
  /** Retry the held payload now. */
  retry: () => Promise<boolean>;
  /** Drop the held payload without sending it. */
  discardQueued: () => void;
};

/**
 * Keeps an unsent form on the device and retries it.
 *
 * Agents work from phones on weak connections, so a submission that fails has
 * to survive rather than vanish with the keystrokes. The draft persists to
 * localStorage as the user types; a submission that cannot complete is held and
 * replayed when the connection returns.
 */
export function useOfflineFormDraft<T>(
  key: string,
  initialState: T,
): OfflineFormDraft<T> {
  const [formState, setFormState] = useState<T>(initialState);
  const [hasDraft, setHasDraft] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [submitState, setSubmitState] = useState<SubmitState>("idle");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [attempts, setAttempts] = useState(0);

  /** Held payload plus the function that sends it, kept out of render. */
  const pending = useRef<{
    data: T;
    submitter: (data: T) => Promise<void>;
  } | null>(null);
  const draftKey = `draft_${key}`;

  const saveDraft = useCallback(
    (data: T) => {
      setFormState(data);
      try {
        localStorage.setItem(draftKey, JSON.stringify(data));
        setHasDraft(true);
      } catch {
        // Quota or private mode; the in-memory state is still correct.
      }
    },
    [draftKey],
  );

  const restoreDraft = useCallback((): T | null => {
    try {
      const saved = localStorage.getItem(draftKey);
      if (saved) {
        const parsed = JSON.parse(saved) as T;
        setFormState(parsed);
        return parsed;
      }
    } catch {
      // Unreadable draft is treated as no draft.
    }
    return null;
  }, [draftKey]);

  const clearDraft = useCallback(() => {
    try {
      localStorage.removeItem(draftKey);
    } catch {
      // Ignore
    }
    setHasDraft(false);
  }, [draftKey]);

  /** Runs the held submitter and reconciles state with the outcome. */
  const attemptSend = useCallback(async (): Promise<boolean> => {
    const job = pending.current;
    if (!job) return false;

    setSubmitState("submitting");
    setSubmitError(null);
    setAttempts((n) => n + 1);

    try {
      await job.submitter(job.data);
      pending.current = null;
      setSubmitState("sent");
      setSubmitError(null);
      setAttempts(0);
      clearDraft();
      return true;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Submission failed.";
      setSubmitError(message);
      // Offline is a hold, not a failure — it will replay on reconnect.
      setSubmitState(
        typeof navigator !== "undefined" && !navigator.onLine
          ? "queued"
          : "failed",
      );
      return false;
    }
  }, [clearDraft]);

  /**
   * Reconnect replay. The listener is registered once, so it reads the current
   * attemptSend through a ref rather than capturing the first one it saw.
   */
  const attemptSendRef = useRef(attemptSend);
  useEffect(() => {
    attemptSendRef.current = attemptSend;
  }, [attemptSend]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    setIsOffline(!navigator.onLine);

    const handleOnline = () => {
      setIsOffline(false);
      // Replay whatever was held while the connection was down.
      if (pending.current) void attemptSendRef.current();
    };
    const handleOffline = () => setIsOffline(true);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    try {
      const saved = localStorage.getItem(draftKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === "object") setHasDraft(true);
      }
    } catch {
      // Storage unavailable — the form still works, just without persistence.
    }

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [draftKey]);

  const submit = useCallback(
    async (
      submitter: (data: T) => Promise<void>,
      data?: T,
    ): Promise<boolean> => {
      const payload = data ?? formState;
      pending.current = { data: payload, submitter };

      if (typeof navigator !== "undefined" && !navigator.onLine) {
        // Hold it rather than attempting a send that cannot succeed.
        setSubmitState("queued");
        setSubmitError(null);
        saveDraft(payload);
        return false;
      }

      return attemptSend();
    },
    [formState, attemptSend, saveDraft],
  );

  const retry = useCallback(() => attemptSend(), [attemptSend]);

  const discardQueued = useCallback(() => {
    pending.current = null;
    setSubmitState("idle");
    setSubmitError(null);
    setAttempts(0);
  }, []);

  return {
    formState,
    setFormState: saveDraft,
    hasDraft,
    restoreDraft,
    clearDraft,
    isOffline,
    submitState,
    submitError,
    attempts,
    submit,
    retry,
    discardQueued,
  };
}
