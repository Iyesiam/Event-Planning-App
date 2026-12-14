"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { Check, KeyRound, Lock, Mail, Phone, ShieldCheck, TriangleAlert, UserRound } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { Avatar } from "@/components/ui/Avatar";
import { PermissionBadge, RoleBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, Note } from "@/components/ui/Card";
import { IconCircle } from "@/components/ui/IconCircle";
import { TextField } from "@/components/ui/Field";
import { PageHeader } from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { api, errorMessage } from "@/lib/api";

function DetailsForm() {
  const { user, refresh } = useAuth();
  const toast = useToast();
  const [fullName, setFullName] = useState(user.fullName);
  const [phone, setPhone] = useState(user.phone ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const changed = fullName.trim() !== user.fullName || phone.replace(/[\s-]/g, "") !== (user.phone ?? "");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      await api("/auth/profile", { method: "PUT", body: { fullName, phone } });
      await refresh();
      toast.success("Your details were saved");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="p-6">
      <CardHeader icon={UserRound} title="Your details" hint="How you appear to support and to the people you help." />
      <form onSubmit={submit} noValidate className="mt-5 space-y-4">
        {error && (
          <Note icon={TriangleAlert} tone="danger">
            {error}
          </Note>
        )}
        <TextField label="Full name" icon={UserRound} value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" required />
        <TextField label="Email" icon={Mail} value={user.email} disabled hint="Ask an administrator to change your email." />
        <TextField label="Phone number" icon={Phone} type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" placeholder="+250 788 000 000" />
        <div className="flex justify-end">
          <Button type="submit" icon={Check} loading={saving} disabled={!changed || !fullName.trim()}>
            Save changes
          </Button>
        </div>
      </form>
    </Card>
  );
}

function PasswordForm() {
  const toast = useToast();
  const [currentPassword, setCurrent] = useState("");
  const [newPassword, setNew] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const tooShort = newPassword.length > 0 && newPassword.length < 8;
  const mismatch = confirm.length > 0 && confirm !== newPassword;
  const ready = currentPassword && newPassword.length >= 8 && confirm === newPassword;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      await api("/auth/change-password", { method: "POST", body: { currentPassword, newPassword } });
      setCurrent("");
      setNew("");
      setConfirm("");
      toast.success("Password changed. Your other devices were signed out.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="p-6">
      <CardHeader icon={Lock} title="Password" hint="Changing it signs you out on every other device." />
      <form onSubmit={submit} noValidate className="mt-5 space-y-4">
        {error && (
          <Note icon={TriangleAlert} tone="danger">
            {error}
          </Note>
        )}
        <TextField label="Current password" icon={Lock} type="password" value={currentPassword} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" required />
        <TextField
          label="New password"
          icon={KeyRound}
          type="password"
          value={newPassword}
          onChange={(e) => setNew(e.target.value)}
          autoComplete="new-password"
          error={tooShort ? "Use at least 8 characters" : undefined}
          hint="At least 8 characters."
          required
        />
        <TextField
          label="Confirm new password"
          icon={KeyRound}
          type="password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          autoComplete="new-password"
          error={mismatch ? "The two passwords do not match" : undefined}
          required
        />
        <div className="flex justify-end">
          <Button type="submit" variant="dark" icon={KeyRound} loading={saving} disabled={!ready}>
            Change password
          </Button>
        </div>
      </form>
    </Card>
  );
}

export default function ProfilePage() {
  const { user } = useAuth();

  return (
    <>
      <PageHeader icon={UserRound} title="My profile" subtitle="Your details, password and what your account can do." />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <Card className="self-start p-6">
          <div className="flex flex-col items-center text-center">
            <Avatar name={user.fullName} size="lg" tone="ink" />
            <p className="mt-4 text-lg font-semibold text-ink">{user.fullName}</p>
            <p className="text-sm text-muted">{user.email}</p>
          </div>
          <div className="mt-6 border-t border-line pt-5">
            <p className="flex items-center gap-2 text-xs font-semibold text-muted">
              <IconCircle icon={ShieldCheck} size="sm" />
              Roles
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {user.roles.length === 0 ? (
                <span className="text-sm text-muted">No role</span>
              ) : (
                user.roles.map((role) => <RoleBadge key={role} name={role} tone="ink" />)
              )}
            </div>
            <p className="mt-5 flex items-center gap-2 text-xs font-semibold text-muted">
              <IconCircle icon={KeyRound} size="sm" />
              Permissions ({user.permissions.length})
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {user.permissions.map((permission) => (
                <PermissionBadge key={permission} name={permission} />
              ))}
            </div>
          </div>
        </Card>

        <div className="space-y-4">
          <DetailsForm />
          <PasswordForm />
        </div>
      </div>
    </>
  );
}
