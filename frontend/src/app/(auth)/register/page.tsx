"use client";

import { Suspense, useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { ArrowLeft, ArrowRight, Check, Lock, Mail, Phone, Sparkles, TriangleAlert, UserRound, UserRoundPlus } from "lucide-react";
import { Logo } from "@/components/layout/Logo";
import { Button } from "@/components/ui/Button";
import { Note } from "@/components/ui/Card";
import { TextField } from "@/components/ui/Field";
import { IconCircle } from "@/components/ui/IconCircle";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";

type StepId = "about" | "signin";
const STEPS: Record<StepId, { title: string; icon: LucideIcon }> = {
  about: { title: "About you", icon: UserRound },
  signin: { title: "Sign-in details", icon: Lock },
};
const ORDER: StepId[] = ["about", "signin"];

/**
 * Sign-up in two short steps: about you → sign-in details. Everyone who signs
 * up here is a customer; staff accounts are made by an admin. The very first
 * account on a fresh install becomes the super admin.
 */
function RegisterForm() {
  const router = useRouter();
  const [needsSetup, setNeedsSetup] = useState(false);
  const [form, setForm] = useState({ fullName: "", email: "", phone: "", password: "" });
  const [step, setStep] = useState<StepId>("about");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ needsSetup: boolean }>("/auth/setup-status").then((res) => setNeedsSetup(res.needsSetup)).catch(() => {});
  }, []);

  const index = ORDER.indexOf(step);
  const last = index === ORDER.length - 1;
  const complete: Record<StepId, boolean> = {
    about: !!form.fullName.trim(),
    signin: !!form.email.trim() && form.password.length >= 8,
  };
  const setF = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async () => {
    setBusy(true);
    try {
      await api("/auth/register", { method: "POST", body: form });
      router.replace("/dashboard");
    } catch (err) {
      const message = errorMessage(err);
      setError(message);
      // take the person back to the step the problem is on
      setStep(/email|password/i.test(message) ? "signin" : "about");
      setBusy(false);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!complete[step]) return;
    setError("");
    if (last) submit();
    else setStep(ORDER[index + 1]);
  };

  return (
    <form onSubmit={onSubmit} noValidate>
      <div className="flex justify-center">
        <Logo />
      </div>
      <h1 className="mt-6 text-center text-2xl font-semibold tracking-tight text-ink">{needsSetup ? "Set up Servia" : "Create your account"}</h1>

      <ol className="mt-5 flex items-center gap-2" aria-label={`Step ${index + 1} of ${ORDER.length}: ${STEPS[step].title}`}>
        {ORDER.map((id, i) => {
          const done = i < index;
          const current = i === index;
          return (
            <li key={id} className={cn("flex items-center gap-2", i < ORDER.length - 1 && "flex-1")} aria-current={current ? "step" : undefined}>
              <button
                type="button"
                onClick={() => done && setStep(id)}
                disabled={!done}
                aria-label={`${STEPS[id].title}${done ? " (done, go back)" : ""}`}
                title={STEPS[id].title}
                className="shrink-0 rounded-full disabled:cursor-default"
              >
                <IconCircle icon={done ? Check : STEPS[id].icon} size="md" tone={current ? "ink" : done ? "success" : "subtle"} />
              </button>
              {i < ORDER.length - 1 && <span className={cn("h-0.5 flex-1 rounded-full", done ? "bg-success" : "bg-line")} aria-hidden />}
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-sm text-muted">
        Step {index + 1} of {ORDER.length} · <span className="font-semibold text-ink">{STEPS[step].title}</span>
      </p>

      {error && (
        <Note icon={TriangleAlert} tone="danger" className="mt-4">
          {error}
        </Note>
      )}

      <div key={step} className="mt-4 min-h-[15rem] animate-fade space-y-4">
        {step === "about" && (
          <>
            {needsSetup ? (
              <Note icon={Sparkles}>
                The first account becomes the <span className="font-semibold text-ink">super admin</span>: it creates the admins, who create the agents.
              </Note>
            ) : (
              <p className="text-sm text-muted">
                An account is optional: you can{" "}
                <Link href="/report" className="font-semibold text-brand-strong hover:underline">
                  report an accident without one
                </Link>
                . With an account, all your reports are together in one place.
              </p>
            )}
            <TextField label="Full name" icon={UserRound} name="name" autoComplete="name" placeholder="Your name" value={form.fullName} onChange={setF("fullName")} autoFocus required />
            <TextField
              label="Phone number"
              icon={Phone}
              type="tel"
              name="tel"
              autoComplete="tel"
              placeholder="+250 788 000 000"
              value={form.phone}
              onChange={setF("phone")}
              hint="Optional. Services may call you about a report you sent."
            />
          </>
        )}

        {step === "signin" && (
          <>
            <TextField label="Email" icon={Mail} type="email" name="email" autoComplete="email" placeholder="you@example.com" value={form.email} onChange={setF("email")} autoFocus required />
            <TextField
              label="Password"
              icon={Lock}
              type="password"
              name="new-password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              value={form.password}
              onChange={setF("password")}
              error={form.password && form.password.length < 8 ? "Use at least 8 characters" : undefined}
              hint="You will log in with your email and this password."
              required
            />
          </>
        )}
      </div>

      <div className="mt-6 flex gap-2">
        {index > 0 && (
          <Button variant="secondary" icon={ArrowLeft} onClick={() => { setError(""); setStep(ORDER[index - 1]); }} disabled={busy}>
            Back
          </Button>
        )}
        <Button type="submit" icon={last ? UserRoundPlus : ArrowRight} className="flex-1" loading={busy} disabled={!complete[step]}>
          {!last ? "Continue" : needsSetup ? "Create super admin account" : "Create account"}
        </Button>
      </div>

      <p className="mt-5 text-center text-sm text-muted">
        Already registered?{" "}
        <Link href="/login" className="font-semibold text-brand-strong hover:underline">
          Log in
        </Link>
      </p>
    </form>
  );
}

export default function RegisterPage() {
  return (
    <Suspense>
      <RegisterForm />
    </Suspense>
  );
}
