"use client";

import React, { useActionState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, AlertCircle } from "lucide-react";

interface LoginFormState {
  error: string | null;
  email: string;
}

export default function LoginPage() {
  const router = useRouter();

  const [state, formAction, isPending] = useActionState<
    LoginFormState,
    FormData
  >(
    async (_prevState, formData) => {
      const email = String(formData.get("email") || "");
      const password = String(formData.get("password") || "");

      try {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });

        const data = await res.json();
        if (!res.ok || !data.success) {
          return {
            error: data.message || "Failed to log in.",
            email,
          };
        }

        router.push("/chat");
        router.refresh();
        return { error: null, email: "" };
      } catch (err: unknown) {
        return {
          error: err instanceof Error ? err.message : "Failed to log in.",
          email,
        };
      }
    },
    { error: null, email: "" }
  );

  return (
    <div className="min-h-screen bg-zinc-50 flex flex-col justify-center items-center px-4 py-12">
      <div className="w-full max-w-sm space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <Link
            href="/"
            className="w-9 h-9 rounded-lg bg-zinc-900 flex items-center justify-center text-white text-xs font-semibold tracking-tight"
          >
            KL
          </Link>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
            Sign in to KnowledgeLens
          </h1>
        </div>

        <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
          {state.error && (
            <div className="flex items-start gap-2 p-3 rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs">
              <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
              <span>{state.error}</span>
            </div>
          )}

          <form action={formAction} className="space-y-3.5">
            <div className="space-y-1">
              <label
                htmlFor="email"
                className="block text-xs font-medium text-zinc-700"
              >
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
                defaultValue={state.email}
                placeholder="you@example.com"
                className="w-full px-3 py-2 rounded-lg border border-zinc-200 bg-white text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-500"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="password"
                className="block text-xs font-medium text-zinc-700"
              >
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                required
                autoComplete="current-password"
                placeholder="••••••••"
                className="w-full px-3 py-2 rounded-lg border border-zinc-200 bg-white text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-500"
              />
            </div>

            <button
              type="submit"
              disabled={isPending}
              className="w-full flex items-center justify-center gap-2 py-2 px-4 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-medium transition-colors disabled:opacity-60 cursor-pointer"
            >
              {isPending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <span>Sign in</span>
              )}
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-zinc-500">
          Don&apos;t have an account?{" "}
          <Link
            href="/signup"
            className="font-medium text-zinc-900 hover:underline"
          >
            Sign up
          </Link>
        </p>
      </div>
    </div>
  );
}
