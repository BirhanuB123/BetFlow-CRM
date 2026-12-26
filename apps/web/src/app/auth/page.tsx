"use client";

import { ArrowRight, KeyRound, Loader2, Lock, Eye, EyeOff } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";

import { clearSession, getSession, API_BASE_URL } from "@/lib/api";
import { LanguageSwitcher } from "@/components/ui/language-switcher";
import { useBranding } from "@/lib/branding-context";
import { useTranslation } from "@/lib/i18n/language-context";

type Mode = "login" | "register" | "forgot" | "reset" | "force_change_password";

type LoginState = {
  email: string;
  password: string;
};

type ForceChangeState = {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
};

type RegisterState = {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  inviteCode: string;
};

type ForgotState = {
  email: string;
};

type ResetState = {
  email: string;
  token: string;
  newPassword: string;
};

/**
 * The building is the hero here. One sharp photograph under a flat navy
 * overlay — no gradient, no floating glass panel, and no invented project
 * detail. The previous panel advertised "Bole Luxury Towers · 24-Story
 * Residential & Commercial Elevation · Selling Through · Live Stacking Locked"
 * above a pulsing dot, none of which came from the database.
 */
const LOGIN_PHOTO = "/tower.png";

/** Trailing icon for every submit button: spinner while in flight, arrow at rest. */
function SubmitIcon({ loading }: { loading: boolean }) {
  return loading ? (
    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
  ) : (
    <ArrowRight className="size-4" aria-hidden="true" />
  );
}

const labelClass = "text-sm font-semibold text-foreground";
const inputClass =
  "mt-1.5 h-11 w-full rounded-lg border border-border bg-card px-3.5 text-sm text-foreground outline-none transition-colors duration-150 placeholder:text-muted-foreground/70 focus:border-primary";

export default function AuthPage() {
  const router = useRouter();
  const { systemName } = useBranding();
  const { t } = useTranslation();
  const [mode, setMode] = useState<Mode>("login");
  const [remember, setRemember] = useState(true);

  const [loginState, setLoginState] = useState<LoginState>({
    email: "",
    password: "",
  });

  const [registerState, setRegisterState] = useState<RegisterState>({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    inviteCode: "",
  });

  const [forgotState, setForgotState] = useState<ForgotState>({
    email: "",
  });

  const [resetState, setResetState] = useState<ResetState>({
    email: "",
    token: "",
    newPassword: "",
  });

  const [forceChangeState, setForceChangeState] = useState<ForceChangeState>({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showResetNewPassword, setShowResetNewPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const session = getSession();
    if (!session?.accessToken) {
      clearSession();
      return;
    }

    let cancelled = false;
    fetch(`${API_BASE_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${session.accessToken}` },
    })
      .then(async (response) => {
        if (cancelled) return;
        if (response.ok) {
          const data = (await response.json()) as {
            user?: { mustChangePassword?: boolean };
          };
          if (data?.user?.mustChangePassword) {
            setMode("force_change_password");
            setFeedback(t("auth.mustChangeNotice"));
          } else {
            router.replace("/dashboard");
          }
        } else {
          clearSession();
        }
      })
      .catch(() => {
        // API unreachable: keep the session, stay on the form.
      });

    return () => {
      cancelled = true;
    };
  }, [router, t]);

  const persistSession = (payload: {
    accessToken: string;
    tenant: unknown;
    user: unknown;
  }) => {
    const store = remember ? window.localStorage : window.sessionStorage;
    const other = remember ? window.sessionStorage : window.localStorage;
    store.setItem("betflow-auth", JSON.stringify(payload));
    other.removeItem("betflow-auth");
  };

  const readErrorMessage = async (response: Response, fallback: string) => {
    try {
      const body = (await response.json()) as { message?: string | string[] };
      if (Array.isArray(body.message)) return body.message.join(", ");
      return body.message || fallback;
    } catch {
      return fallback;
    }
  };

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setFeedback(null);

    try {
      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(loginState),
      });

      if (!response.ok) {
        throw new Error(
          await readErrorMessage(response, t("auth.errSignIn")),
        );
      }

      const resData = (await response.json()) as {
        accessToken: string;
        tenant: unknown;
        user: { mustChangePassword?: boolean };
      };

      persistSession(resData);

      if (resData?.user?.mustChangePassword) {
        setForceChangeState({
          currentPassword: loginState.password,
          newPassword: "",
          confirmPassword: "",
        });
        setMode("force_change_password");
        setFeedback(t("auth.mustChangeNotice"));
        return;
      }

      setFeedback(t("auth.signedInRedirecting"));
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("auth.errGeneric"));
    } finally {
      setLoading(false);
    }
  };

  const handleForceChangePassword = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setFeedback(null);

    if (forceChangeState.newPassword !== forceChangeState.confirmPassword) {
      setError(t("auth.errPasswordMismatch"));
      setLoading(false);
      return;
    }

    const session = getSession();
    if (!session?.accessToken) {
      setError(t("auth.errSessionExpired"));
      setMode("login");
      setLoading(false);
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/auth/change-password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.accessToken}`,
        },
        body: JSON.stringify({
          currentPassword: forceChangeState.currentPassword,
          newPassword: forceChangeState.newPassword,
        }),
      });

      if (!response.ok) {
        throw new Error(
          await readErrorMessage(response, t("auth.errPasswordCriteria")),
        );
      }

      // Update stored session so user.mustChangePassword is false
      const store = remember ? window.localStorage : window.sessionStorage;
      const existing = getSession();
      if (existing && existing.user && typeof existing.user === "object") {
        store.setItem(
          "betflow-auth",
          JSON.stringify({
            ...existing,
            user: {
              ...(existing.user as Record<string, unknown>),
              mustChangePassword: false,
            },
          }),
        );
      }

      setFeedback(t("auth.passwordUpdated"));
      setTimeout(() => {
        router.push("/dashboard");
      }, 700);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("auth.errPasswordUpdate"));
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setFeedback(null);

    try {
      const response = await fetch(`${API_BASE_URL}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...registerState,
          inviteCode: registerState.inviteCode.trim() || undefined,
        }),
      });

      if (!response.ok) {
        throw new Error(
          await readErrorMessage(response, t("auth.errRegister")),
        );
      }

      const resData = (await response.json()) as {
        requiresApproval?: boolean;
        message?: string;
      };

      if (resData.requiresApproval) {
        setFeedback(resData.message || t("auth.pendingApproval"));
        setMode("login");
        setLoginState({
          email: registerState.email,
          password: registerState.password,
        });
        return;
      }

      // Automatically sign in if auto-approved via Invite Code
      const loginRes = await fetch(`${API_BASE_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: registerState.email,
          password: registerState.password,
        }),
      });

      if (loginRes.ok) {
        persistSession(await loginRes.json());
        setFeedback(t("auth.accountActivated"));
        router.push("/dashboard");
      } else {
        setFeedback(t("auth.registeredSignIn"));
        setMode("login");
        setLoginState({
          email: registerState.email,
          password: registerState.password,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t("auth.errRegisterFailed"));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setFeedback(null);

    try {
      const response = await fetch(`${API_BASE_URL}/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(forgotState),
      });

      if (!response.ok) {
        throw new Error(
          await readErrorMessage(response, t("auth.errForgot")),
        );
      }

      const resData = (await response.json()) as {
        message?: string;
        resetToken?: string;
      };

      setResetState((prev) => ({
        ...prev,
        email: forgotState.email,
        token: resData.resetToken || prev.token,
      }));

      setFeedback(resData.message || t("auth.resetCodeGenerated"));
      setMode("reset");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("auth.errRequestFailed"));
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setFeedback(null);

    try {
      const response = await fetch(`${API_BASE_URL}/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(resetState),
      });

      if (!response.ok) {
        throw new Error(
          await readErrorMessage(response, t("auth.errReset")),
        );
      }

      const resData = (await response.json()) as { message?: string };
      setFeedback(resData.message || t("auth.resetSuccess"));
      setLoginState((prev) => ({
        ...prev,
        email: resetState.email,
        password: "",
      }));
      setMode("login");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("auth.errPasswordUpdate"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen w-full bg-card font-sans text-foreground">
      <div className="grid min-h-screen w-full lg:grid-cols-2">
        {/* Left: the building, under a flat navy overlay. Desktop only. */}
        <div
          data-surface="navy"
          className="relative hidden overflow-hidden bg-brand-900 lg:flex lg:flex-col lg:justify-between lg:p-12"
        >
          <Image
            src={LOGIN_PHOTO}
            alt=""
            fill
            priority
            sizes="50vw"
            className="object-cover"
          />
          {/* Flat overlay, not a gradient: the photo stays sharp and the type
              on top keeps a predictable contrast ratio. */}
          <div className="absolute inset-0 bg-brand-900/78" />

          <div className="relative z-10 flex items-center gap-3">
            <Image
              src="/betflow-mark.svg"
              alt=""
              width={36}
              height={36}
              className="rounded-lg bg-primary p-1"
            />
            <p className="text-base font-bold tracking-tight text-white">
              {systemName}
            </p>
          </div>

          <p className="relative z-10 max-w-md text-xl font-semibold leading-snug text-white">
            {t("auth.heroLine")}
          </p>
        </div>

        {/* Right: the form. */}
        <div className="flex min-h-screen flex-col bg-card">
          {/* Phones get a short navy header in place of the photo panel, so the
              brand is still present without a bare white screen. */}
          <div
            data-surface="navy"
            className="flex items-center justify-between gap-3 bg-brand-900 px-4 py-5 lg:hidden"
          >
            <div className="flex items-center gap-2.5">
              <Image
                src="/betflow-mark.svg"
                alt=""
                width={28}
                height={28}
                className="rounded-lg bg-primary p-1"
              />
              <p className="text-sm font-bold tracking-tight text-white">
                {systemName}
              </p>
            </div>
            <LanguageSwitcher variant="dark" />
          </div>

          <div className="flex flex-1 flex-col justify-center px-4 py-8 sm:px-6 lg:px-12">
            <div className="mx-auto w-full max-w-[400px] space-y-6">
              {/* Header */}
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight text-foreground">
                    {t("auth.portalAccess")}
                  </h1>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {t("auth.portalAccessHint")}
                  </p>
                </div>
                <div className="hidden lg:block">
                  <LanguageSwitcher variant="light" />
                </div>
              </div>

              {/* Mode switcher. An underline rather than a pill: it reads as
                  navigation between two forms, not as a pair of buttons. */}
              <div
                role="tablist"
                aria-label={t("auth.portalAccess")}
                className="flex border-b border-border"
              >
                {(
                  [
                    { id: "login", label: t("auth.signIn") },
                    { id: "register", label: t("auth.register") },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={mode === tab.id}
                    onClick={() => {
                      setMode(tab.id);
                      setError(null);
                      setFeedback(null);
                    }}
                    className={`-mb-px border-b-2 px-4 py-2.5 text-sm transition-colors duration-150 ${
                      mode === tab.id
                        ? "border-primary font-semibold text-primary"
                        : "border-transparent font-medium text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {error ? (
                <p
                  role="alert"
                  className="rounded-lg border border-danger/25 bg-danger/10 px-3 py-2.5 text-sm font-medium text-danger"
                >
                  {error}
                </p>
              ) : feedback ? (
                <p
                  role="status"
                  className="rounded-lg border border-success/25 bg-success/10 px-3 py-2.5 text-sm font-medium text-success"
                >
                  {feedback}
                </p>
              ) : null}

            {mode === "login" ? (
              <form className="mt-5 grid gap-4" onSubmit={handleLogin}>
                <label className="block">
                  <span className={labelClass}>{t("auth.email")}</span>
                  <input
                    className={inputClass}
                    type="email"
                    autoComplete="email"
                    placeholder="you@betflow.com"
                    value={loginState.email}
                    onChange={(e) =>
                      setLoginState((s) => ({ ...s, email: e.target.value }))
                    }
                    required
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>{t("auth.password")}</span>
                  <div className="relative flex items-center">
                    <input
                      className={`${inputClass} pr-10`}
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder="••••••••"
                      value={loginState.password}
                      onChange={(e) =>
                        setLoginState((s) => ({ ...s, password: e.target.value }))
                      }
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground focus:outline-none cursor-pointer mt-0.5"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? (
                        <EyeOff className="size-4" />
                      ) : (
                        <Eye className="size-4" />
                      )}
                    </button>
                  </div>
                </label>

                <div className="flex items-center justify-between pt-1">
                  <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
                    <input
                      type="checkbox"
                      className="size-4 rounded border-border accent-primary"
                      checked={remember}
                      onChange={(e) => setRemember(e.target.checked)}
                    />
                    {t("auth.rememberMe")}
                  </label>

                  <button
                    type="button"
                    onClick={() => {
                      setMode("forgot");
                      setError(null);
                      setFeedback(null);
                      setForgotState({ email: loginState.email });
                    }}
                    className="text-xs font-medium text-primary hover:text-primary/90 hover:underline"
                  >
                    {t("auth.forgotPasswordLink")}
                  </button>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={loading}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors duration-150 hover:bg-brand-500 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {loading ? t("auth.signingIn") : t("auth.signInBtn")}
                    <SubmitIcon loading={loading} />
                  </button>
                </div>

                <p className="pt-2 text-center text-sm text-muted-foreground">
                  {t("auth.noAccount")}{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setMode("register");
                      setError(null);
                      setFeedback(null);
                    }}
                    className="font-medium text-primary hover:text-primary/90 hover:underline"
                  >
                    {t("auth.registerHere")}
                  </button>
                </p>
              </form>
            ) : mode === "register" ? (
              <form className="mt-5 grid gap-3.5" onSubmit={handleRegister}>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className={labelClass}>{t("auth.firstName")}</span>
                    <input
                      className={inputClass}
                      type="text"
                      value={registerState.firstName}
                      onChange={(e) =>
                        setRegisterState((s) => ({
                          ...s,
                          firstName: e.target.value,
                        }))
                      }
                      required
                    />
                  </label>
                  <label className="block">
                    <span className={labelClass}>{t("auth.lastName")}</span>
                    <input
                      className={inputClass}
                      type="text"
                      value={registerState.lastName}
                      onChange={(e) =>
                        setRegisterState((s) => ({
                          ...s,
                          lastName: e.target.value,
                        }))
                      }
                      required
                    />
                  </label>
                </div>

                <label className="block">
                  <span className={labelClass}>{t("auth.email")}</span>
                  <input
                    className={inputClass}
                    type="email"
                    autoComplete="email"
                    placeholder="you@betflow.com"
                    value={registerState.email}
                    onChange={(e) =>
                      setRegisterState((s) => ({ ...s, email: e.target.value }))
                    }
                    required
                  />
                </label>

                <label className="block">
                  <span className={labelClass}>{t("auth.password")}</span>
                  <div className="relative flex items-center">
                    <input
                      className={`${inputClass} pr-10`}
                      type={showRegisterPassword ? "text" : "password"}
                      autoComplete="new-password"
                      placeholder="••••••••"
                      value={registerState.password}
                      onChange={(e) =>
                        setRegisterState((s) => ({
                          ...s,
                          password: e.target.value,
                        }))
                      }
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegisterPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground focus:outline-none cursor-pointer mt-0.5"
                      aria-label={showRegisterPassword ? "Hide password" : "Show password"}
                    >
                      {showRegisterPassword ? (
                        <EyeOff className="size-4" />
                      ) : (
                        <Eye className="size-4" />
                      )}
                    </button>
                  </div>
                </label>

                <label className="block">
                  <span className={labelClass}>{t("auth.inviteCode")}</span>
                  <input
                    className={inputClass}
                    type="text"
                    value={registerState.inviteCode}
                    onChange={(e) =>
                      setRegisterState((s) => ({
                        ...s,
                        inviteCode: e.target.value,
                      }))
                    }
                  />
                  <span className="mt-1 block text-xs font-medium text-muted-foreground">
                    {t("auth.inviteCodeHint")}
                  </span>
                </label>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={loading}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors duration-150 hover:bg-brand-500 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {loading ? t("auth.registering") : t("auth.registerBtn")}
                    <SubmitIcon loading={loading} />
                  </button>
                </div>

                <p className="pt-2 text-center text-sm text-muted-foreground">
                  {t("auth.haveAccount")}{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setMode("login");
                      setError(null);
                      setFeedback(null);
                    }}
                    className="font-medium text-primary hover:text-primary/90 hover:underline"
                  >
                    {t("auth.signIn")}
                  </button>
                </p>
              </form>
            ) : mode === "forgot" ? (
              <form className="mt-5 grid gap-4" onSubmit={handleForgotPassword}>
                <div className="rounded-xl bg-primary/10 border border-primary/20 p-3.5 text-xs text-primary">
                  <p className="font-bold flex items-center gap-1.5 text-primary">
                    <KeyRound className="size-4" /> {t("auth.forgotPassword")}
                  </p>
                  <p className="mt-1 text-muted-foreground font-medium">
                    Enter your account email address below to generate a 6-digit password verification code.
                  </p>
                </div>

                <label className="block">
                  <span className={labelClass}>{t("auth.email")}</span>
                  <input
                    className={inputClass}
                    type="email"
                    placeholder="you@betflow.com"
                    value={forgotState.email}
                    onChange={(e) => setForgotState({ email: e.target.value })}
                    required
                  />
                </label>

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors duration-150 hover:bg-brand-500 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? t("auth.signingIn") : t("auth.forgotBtn")}
                  <SubmitIcon loading={loading} />
                </button>

                <p className="pt-2 text-center text-sm text-muted-foreground">
                  Remember your password?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setMode("login");
                      setError(null);
                      setFeedback(null);
                    }}
                    className="font-medium text-primary hover:text-primary/90 hover:underline"
                  >
                    {t("auth.backToSignIn")}
                  </button>
                </p>
              </form>
            ) : mode === "force_change_password" ? (
              <form className="mt-5 grid gap-4" onSubmit={handleForceChangePassword}>
                <div className="rounded-xl bg-warning/10 p-3.5 text-xs text-warning-strong border border-warning/20">
                  <p className="font-bold flex items-center gap-1.5 text-warning-strong">
                    <Lock className="size-4" /> {t("auth.forceChangePassword")}
                  </p>
                  <p className="mt-1 text-muted-foreground font-medium">
                    {t("auth.changePasswordPrompt")}
                  </p>
                </div>

                <label className="block">
                  <span className={labelClass}>{t("auth.currentPassword")}</span>
                  <div className="relative flex items-center">
                    <input
                      className={`${inputClass} pr-10`}
                      type={showCurrentPassword ? "text" : "password"}
                      placeholder="••••••••"
                      value={forceChangeState.currentPassword}
                      onChange={(e) =>
                        setForceChangeState((s) => ({
                          ...s,
                          currentPassword: e.target.value,
                        }))
                      }
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground focus:outline-none cursor-pointer mt-0.5"
                      aria-label={showCurrentPassword ? "Hide password" : "Show password"}
                    >
                      {showCurrentPassword ? (
                        <EyeOff className="size-4" />
                      ) : (
                        <Eye className="size-4" />
                      )}
                    </button>
                  </div>
                </label>

                <label className="block">
                  <span className={labelClass}>{t("auth.newPassword")}</span>
                  <div className="relative flex items-center">
                    <input
                      className={`${inputClass} pr-10`}
                      type={showNewPassword ? "text" : "password"}
                      placeholder="••••••••"
                      value={forceChangeState.newPassword}
                      onChange={(e) =>
                        setForceChangeState((s) => ({
                          ...s,
                          newPassword: e.target.value,
                        }))
                      }
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground focus:outline-none cursor-pointer mt-0.5"
                      aria-label={showNewPassword ? "Hide password" : "Show password"}
                    >
                      {showNewPassword ? (
                        <EyeOff className="size-4" />
                      ) : (
                        <Eye className="size-4" />
                      )}
                    </button>
                  </div>
                  <span className="mt-1 block text-xs text-muted-foreground font-medium">
                    Must be at least 8 characters with upper, lowercase, and a number or symbol.
                  </span>
                </label>

                <label className="block">
                  <span className={labelClass}>{t("auth.confirmPassword")}</span>
                  <div className="relative flex items-center">
                    <input
                      className={`${inputClass} pr-10`}
                      type={showConfirmPassword ? "text" : "password"}
                      placeholder="••••••••"
                      value={forceChangeState.confirmPassword}
                      onChange={(e) =>
                        setForceChangeState((s) => ({
                          ...s,
                          confirmPassword: e.target.value,
                        }))
                      }
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground focus:outline-none cursor-pointer mt-0.5"
                      aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="size-4" />
                      ) : (
                        <Eye className="size-4" />
                      )}
                    </button>
                  </div>
                </label>

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors duration-150 hover:bg-brand-500 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? t("auth.signingIn") : t("auth.changePasswordBtn")}
                  <SubmitIcon loading={loading} />
                </button>

                <p className="pt-2 text-center text-sm text-muted-foreground">
                  <button
                    type="button"
                    onClick={() => {
                      clearSession();
                      setMode("login");
                      setError(null);
                      setFeedback(null);
                    }}
                    className="font-medium text-primary hover:text-primary/90 hover:underline"
                  >
                    {t("auth.backToSignIn")}
                  </button>
                </p>
              </form>
            ) : (
              <form className="mt-5 grid gap-4" onSubmit={handleResetPassword}>
                <div className="rounded-xl bg-warning/10 p-3.5 text-xs text-warning-strong border border-warning/20">
                  <p className="font-semibold flex items-center gap-1.5 text-warning-strong">
                    <Lock className="size-4" /> {t("auth.resetPassword")}
                  </p>
                  <p className="mt-1 text-warning-strong">
                    {t("auth.resetPrompt")}
                  </p>
                </div>

                <label className="block">
                  <span className={labelClass}>{t("auth.email")}</span>
                  <input
                    className={inputClass}
                    type="email"
                    placeholder="you@betflow.com"
                    value={resetState.email}
                    onChange={(e) =>
                      setResetState((s) => ({ ...s, email: e.target.value }))
                    }
                    required
                  />
                </label>

                <label className="block">
                  <span className={labelClass}>{t("auth.resetToken")}</span>
                  <input
                    className={inputClass}
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={resetState.token}
                    onChange={(e) =>
                      setResetState((s) => ({ ...s, token: e.target.value }))
                    }
                    required
                  />
                </label>

                <label className="block">
                  <span className={labelClass}>{t("auth.newPassword")}</span>
                  <div className="relative flex items-center">
                    <input
                      className={`${inputClass} pr-10`}
                      type={showResetNewPassword ? "text" : "password"}
                      placeholder="••••••••"
                      value={resetState.newPassword}
                      onChange={(e) =>
                        setResetState((s) => ({ ...s, newPassword: e.target.value }))
                      }
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowResetNewPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground focus:outline-none cursor-pointer mt-0.5"
                      aria-label={showResetNewPassword ? "Hide password" : "Show password"}
                    >
                      {showResetNewPassword ? (
                        <EyeOff className="size-4" />
                      ) : (
                        <Eye className="size-4" />
                      )}
                    </button>
                  </div>
                </label>

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors duration-150 hover:bg-brand-500 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? t("auth.signingIn") : t("auth.resetBtn")}
                  <SubmitIcon loading={loading} />
                </button>

                <p className="pt-2 text-center text-sm text-muted-foreground">
                  Cancel reset?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setMode("login");
                      setError(null);
                      setFeedback(null);
                    }}
                    className="font-medium text-primary hover:text-primary/90 hover:underline"
                  >
                    {t("auth.backToSignIn")}
                  </button>
                </p>
              </form>
            )}

              <footer className="space-y-2 border-t border-border pt-4 text-center text-xs text-muted-foreground">
                <p>
                  <a
                    href="https://www.gebetatech.com"
                    className="rounded transition-colors duration-150 hover:text-foreground"
                  >
                    {t("auth.developedBy")}
                  </a>
                </p>
                <p>{t("auth.internalUseOnly")}</p>
              </footer>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
