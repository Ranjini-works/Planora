"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { getSupabase } from "@/lib/supabase/client";
import { errorMessage, safeNextPath } from "@/lib/utils";

const emailSchema = z.string().trim().email("Enter a valid email address");
const passwordSchema = z.string().min(8, "Use at least 8 characters");

type Mode = "sign-in" | "sign-up" | "forgot" | "reset";

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNextPath(params.get("next"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(params.get("error"));
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const origin = typeof window !== "undefined" ? window.location.origin : "";

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const sb = getSupabase();
    try {
      if (mode !== "reset") {
        const parsed = emailSchema.safeParse(email);
        if (!parsed.success) return setError(parsed.error.issues[0].message);
      }
      if (mode !== "forgot") {
        const parsed = passwordSchema.safeParse(password);
        if (!parsed.success) return setError(parsed.error.issues[0].message);
      }
      setLoading(true);
      if (mode === "sign-in") {
        const { error: err } = await sb.auth.signInWithPassword({ email: email.trim(), password });
        if (err) throw err;
        router.replace(next);
        router.refresh();
      } else if (mode === "sign-up") {
        const { data, error: err } = await sb.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { display_name: name.trim().slice(0, 80) },
            emailRedirectTo: `${origin}/auth/callback?next=/onboarding`,
          },
        });
        if (err) throw err;
        if (data.session) {
          router.replace("/onboarding");
          router.refresh();
        } else {
          setNotice("Check your inbox to confirm your email, then sign in.");
        }
      } else if (mode === "forgot") {
        const { error: err } = await sb.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${origin}/auth/callback?next=/reset-password`,
        });
        if (err) throw err;
        setNotice("If an account exists for that email, a reset link is on its way.");
      } else {
        const { error: err } = await sb.auth.updateUser({ password });
        if (err) throw err;
        router.replace("/today");
        router.refresh();
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  const titles: Record<Mode, [string, string]> = {
    "sign-in": ["Welcome back", "Sign in to open your planner."],
    "sign-up": ["Create your planner", "It takes less than a minute."],
    forgot: ["Reset your password", "We will email you a secure link."],
    reset: ["Choose a new password", "Use at least 8 characters."],
  };

  return (
    <form onSubmit={submit} className="animate-fade-up space-y-5" noValidate>
      <div>
        <h1 className="text-[30px] font-bold tracking-tight">{titles[mode][0]}</h1>
        <p className="mt-1 text-muted">{titles[mode][1]}</p>
      </div>

      {mode === "sign-up" ? (
        <TextField label="Your name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" maxLength={80} optional />
      ) : null}
      {mode !== "reset" ? (
        <TextField label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
      ) : null}
      {mode !== "forgot" ? (
        <TextField
          label={mode === "reset" ? "New password" : "Password"}
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
          required
          minLength={8}
        />
      ) : null}

      {error ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p role="status" className="rounded-xl bg-sage px-3.5 py-2.5 text-sm text-sage-strong">
          {notice}
        </p>
      ) : null}

      <Button type="submit" variant="primary" size="lg" className="w-full" loading={loading}>
        {mode === "sign-in" ? "Sign in" : mode === "sign-up" ? "Create account" : mode === "forgot" ? "Send reset link" : "Save password"}
      </Button>

      <div className="flex flex-wrap justify-between gap-2 text-sm text-muted">
        {mode === "sign-in" ? (
          <>
            <Link className="font-semibold text-ink underline-offset-4 hover:underline" href={`/sign-up${next !== "/today" ? `?next=${encodeURIComponent(next)}` : ""}`}>
              Create an account
            </Link>
            <Link className="underline-offset-4 hover:underline" href="/forgot-password">
              Forgot password?
            </Link>
          </>
        ) : (
          <Link className="font-semibold text-ink underline-offset-4 hover:underline" href="/sign-in">
            Back to sign in
          </Link>
        )}
      </div>
    </form>
  );
}
