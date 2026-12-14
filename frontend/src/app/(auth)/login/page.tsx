"use client";

import { Suspense, useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock, LogIn, Mail, Sparkles, TriangleAlert } from "lucide-react";
import { Logo } from "@/components/layout/Logo";
import { Button } from "@/components/ui/Button";
import { Note } from "@/components/ui/Card";
import { TextField } from "@/components/ui/Field";
import { Toggle } from "@/components/ui/Toggle";
import { api, errorMessage } from "@/lib/api";

/** Only follow redirects back into this app. */
function safeRedirect(target: string | null): string {
  return target && target.startsWith("/") && !target.startsWith("//") ? target : "/dashboard";
}

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  // off by default: staff on a shared computer should be signed out after the day
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);

  // On a fresh install there is nobody to log in as yet
  useEffect(() => {
    api<{ needsSetup: boolean }>("/auth/setup-status")
      .then((res) => setNeedsSetup(res.needsSetup))
      .catch(() => {});
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await api("/auth/login", { method: "POST", body: { email, password, remember } });
      router.replace(safeRedirect(params.get("redirect")));
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate>
      <div className="flex justify-center">
        <Logo />
      </div>
      <h1 className="mt-8 text-center text-2xl font-semibold tracking-tight text-ink">Log in to your account</h1>
      <p className="mt-2 text-center text-sm text-muted">Welcome back. Enter your details to continue.</p>

      {needsSetup && (
        <Note icon={Sparkles} className="mt-6">
          No accounts exist yet.{" "}
          <Link href="/register" className="font-semibold text-brand-strong hover:underline">
            Create the first one
          </Link>{" "}
          to become the super admin.
        </Note>
      )}

      {error && (
        <Note icon={TriangleAlert} tone="danger" className="mt-6">
          {error}
        </Note>
      )}

      <div className="mt-6 space-y-4">
        <TextField
          label="Email"
          icon={Mail}
          type="email"
          name="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoFocus
        />
        <TextField
          label="Password"
          icon={Lock}
          type="password"
          name="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 rounded-panel bg-subtle px-4 py-3">
        <span className="min-w-0">
          <span className="block text-sm font-medium text-ink">Keep me signed in</span>
          <span className="block text-xs text-muted">For 30 days on this computer. Leave off on a shared one.</span>
        </span>
        <Toggle state={remember ? "on" : "off"} label="Keep me signed in" onChange={() => setRemember((r) => !r)} />
      </div>

      <Button type="submit" icon={LogIn} className="mt-6 w-full" loading={busy} disabled={!email || !password}>
        Log in
      </Button>

      <p className="mt-6 text-center text-sm text-muted">
        New here?{" "}
        <Link href="/register" className="font-semibold text-brand-strong hover:underline">
          Create an account
        </Link>
      </p>
    </form>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
