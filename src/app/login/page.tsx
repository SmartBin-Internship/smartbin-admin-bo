"use client";

import { useState } from "react";
import Image from "next/image";
import { BadgeCheck, Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import loginBackground from "@/assets/images/Bg_Log.jpg";
import {
  login as loginRequest,
  hasPortalAccess,
} from "@/services/auth.service";

const TOKEN_STORAGE_KEY = "smartbin-auth-token";
const USER_STORAGE_KEY = "smartbin-auth-user";
const REMEMBER_ME_KEY = "smartbin-auth-remember-me";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(() => {
    if (typeof window === "undefined") {
      return false;
    }

    const savedRememberMe = window.localStorage.getItem(REMEMBER_ME_KEY);
    return savedRememberMe === null ? false : savedRememberMe === "true";
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    setErrorMessage("");

    try {
      const result = await loginRequest({ email, password });

      if (!hasPortalAccess(result.user?.role)) {
        throw new Error(
          "Access denied. Only administrator accounts can sign in to this portal.",
        );
      }

      const storage = rememberMe ? window.localStorage : window.sessionStorage;

      storage.setItem(TOKEN_STORAGE_KEY, result.accessToken);
      storage.setItem(USER_STORAGE_KEY, JSON.stringify(result.user));
      window.localStorage.setItem(REMEMBER_ME_KEY, String(rememberMe));

      if (rememberMe) {
        window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
        window.sessionStorage.removeItem(USER_STORAGE_KEY);
      } else {
        window.localStorage.removeItem(TOKEN_STORAGE_KEY);
        window.localStorage.removeItem(USER_STORAGE_KEY);
      }

      window.location.href = "/dashboard";
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to sign in";
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,rgba(16,185,129,0.22),transparent_35%),radial-gradient(circle_at_bottom_right,rgba(59,130,246,0.18),transparent_30%),linear-gradient(180deg,#f8fafc_0%,#eef2ff_100%)] px-4 py-6 dark:bg-[radial-gradient(circle_at_top_left,rgba(16,185,129,0.18),transparent_35%),radial-gradient(circle_at_bottom_right,rgba(59,130,246,0.14),transparent_30%),linear-gradient(180deg,#020617_0%,#0f172a_100%)] sm:px-6 lg:px-8">
      <div className="mx-auto flex min-h-[calc(100vh-3rem)] max-w-7xl items-center justify-center">
        <section className="grid w-full overflow-hidden rounded-4xl border border-white/60 bg-white/85 shadow-[0_30px_80px_rgba(15,23,42,0.12)] backdrop-blur-xl dark:border-white/10 dark:bg-zinc-950/80 lg:min-h-160 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="relative flex min-h-88 flex-col justify-between overflow-hidden bg-slate-900 p-8 text-white sm:p-10 lg:p-12">
            <Image
              src={loginBackground}
              alt="SmartBin login background"
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(15,23,42,0.92),rgba(15,118,110,0.55))]" />
            <div className="absolute inset-0 bg-linear-to-t from-slate-950/90 via-slate-950/35 to-slate-900/20" />
            <div className="absolute -left-16 top-16 h-48 w-48 rounded-full bg-cyan-400/10 blur-3xl" />
            <div className="absolute -right-16 bottom-10 h-56 w-56 rounded-full bg-emerald-400/10 blur-3xl" />
            <div className="relative z-10 flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 backdrop-blur-md">
                <BadgeCheck className="h-6 w-6 text-cyan-300" />
              </div>
              <div>
                <p className="text-sm font-semibold tracking-wide text-white/90">
                  SmartBin Admin
                </p>
                <p className="text-xs text-white/60">Operations dashboard</p>
              </div>
            </div>

            <div className="relative z-10 max-w-lg space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-medium uppercase tracking-[0.2em] text-white/85 backdrop-blur-sm">
                Connected fleet management
              </div>
              <div className="space-y-4">
                <h1 className="max-w-md text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl lg:text-[3.5rem]">
                  Monitor Smarter.
                  <br />
                  Manage Faster.
                  <br />
                  Connect Anywhere.
                </h1>
                <p className="max-w-md text-sm leading-6 text-white/72 sm:text-base">
                  Track smart bins, gateways, owners, and activity from a single
                  command center built for daily operations.
                </p>
              </div>
            </div>

            <div className="relative z-10 flex items-center gap-3 text-xs text-white/60">
              <span className="h-px w-8 bg-white/35" />
              Built for responsive control rooms and field teams
            </div>
          </div>

          <div className="flex items-center justify-center p-6 sm:p-10 lg:p-12">
            <div className="w-full max-w-md">
              <div className="mb-8 space-y-3">
                <h2 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                  Welcome Back!
                </h2>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  Log in to start managing smart assets as admin.
                </p>
              </div>

              <form className="space-y-5" onSubmit={handleSubmit}>
                <label className="block space-y-2">
                  <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                    Email
                  </span>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                    <input
                      type="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="Input your email"
                      autoComplete="email"
                      required
                      className="h-12 w-full rounded-xl border border-zinc-200 bg-white pl-10 pr-4 text-sm text-zinc-900 outline-none transition-colors placeholder:text-zinc-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-50"
                    />
                  </div>
                </label>

                <label className="block space-y-2">
                  <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                    Password
                  </span>
                  <div className="relative">
                    <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder="Input your password"
                      autoComplete="current-password"
                      required
                      className="h-12 w-full rounded-xl border border-zinc-200 bg-white pl-10 pr-12 text-sm text-zinc-900 outline-none transition-colors placeholder:text-zinc-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-50"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((current) => !current)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 transition-colors hover:text-zinc-600 dark:hover:text-zinc-200"
                      aria-label="Toggle password visibility"
                    >
                      {showPassword ? (
                        <Eye className="h-4 w-4" />
                      ) : (
                        <EyeOff className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </label>

                <div className="flex items-center justify-between text-xs">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="h-4 w-4 rounded border-zinc-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span className="text-zinc-600 dark:text-zinc-400">
                      Remember session
                    </span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex h-12 w-full items-center justify-center rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white shadow-lg shadow-emerald-600/20 transition-transform hover:-translate-y-0.5 hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70 dark:focus:ring-offset-zinc-950"
                >
                  {isSubmitting ? "Signing In..." : "Sign In"}
                </button>

                {errorMessage && (
                  <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/40 dark:bg-rose-950/20 dark:text-rose-300">
                    {errorMessage}
                  </p>
                )}

                <p className="text-center text-xs text-zinc-500 dark:text-zinc-500">
                  Sign in with a valid admin account to continue.
                </p>
              </form>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
