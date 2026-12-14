"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Boxes, Hash, Info, KeyRound, Lock, ShieldCheck, UserCog } from "lucide-react";
import { RequirePermission } from "@/components/auth/AuthProvider";
import { ActiveBadge, ModuleBadge, PermissionLevels } from "@/components/ui/Badge";
import { Card, CardHeader, Detail, Note } from "@/components/ui/Card";
import { IconCircle } from "@/components/ui/IconCircle";
import { DetailSkeleton } from "@/components/ui/Skeleton";
import { PageHeader } from "@/components/ui/PageHeader";
import { ErrorState } from "@/components/ui/States";
import { api, errorMessage } from "@/lib/api";
import { humanize } from "@/lib/format";
import { P } from "@/lib/permissions";
import type { Permission, Role } from "@/lib/types";

function PermissionView() {
  const id = Number(useParams<{ id: string }>().id);
  const [data, setData] = useState<{ permission: Permission; roles: Role[] } | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [{ permissions }, { roles }] = await Promise.all([
        api<{ permissions: Permission[] }>("/admin/permissions"),
        api<{ roles: Role[] }>("/admin/roles"),
      ]);
      const permission = permissions.find((p) => p.id === id);
      if (!permission) throw new Error("Permission not found");
      setData({ permission, roles: roles.filter((r) => r.permissionIds?.includes(id)) });
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (error) {
    return (
      <>
        <PageHeader icon={KeyRound} title="Permission" back={{ href: "/permissions", label: "Permissions" }} />
        <Card>
          <ErrorState message={error} onRetry={load} />
        </Card>
      </>
    );
  }
  if (!data) return <DetailSkeleton label="Loading permission" />;

  const { permission, roles } = data;

  return (
    <>
      <PageHeader
        icon={KeyRound}
        title={humanize(permission.name)}
        subtitle={permission.description ?? undefined}
        back={{ href: "/permissions", label: "Permissions" }}
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <Card className="self-start p-6">
          <CardHeader icon={Info} title="Details" />
          <dl className="mt-5 space-y-4">
            <Detail icon={Boxes} label="Module"><ModuleBadge module={permission.module} /></Detail>
            <Detail icon={UserCog} label="Only for"><PermissionLevels tiers={permission.tiers} own={permission.own} /></Detail>
            <Detail icon={Hash} label="Code"><code className="rounded-md bg-subtle px-1.5 py-0.5 text-xs">{permission.name}</code></Detail>
            <Detail icon={ShieldCheck} label="Granted by">{roles.length === 1 ? "1 role" : `${roles.length} roles`}</Detail>
          </dl>
          <Note icon={Lock} className="mt-5">
            Permissions are part of the application and cannot be edited. To change who has this one, edit a role.
          </Note>
        </Card>

        <Card className="p-6">
          <CardHeader icon={ShieldCheck} title="Roles that grant it" hint="Anyone holding one of these active roles has this permission." />
          {roles.length === 0 ? (
            <p className="mt-4 text-sm text-muted">No role grants this permission yet.</p>
          ) : (
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {roles.map((role) => (
                <li key={role.id} className="flex items-center justify-between gap-3 rounded-full bg-subtle p-2">
                  <span className="flex min-w-0 items-center gap-2.5">
                    <IconCircle icon={ShieldCheck} size="lg" tone="surface" />
                    <span className="min-w-0">
                      <Link href={`/roles/${role.id}`} className="block truncate text-sm leading-4 font-semibold text-ink hover:text-brand-strong">
                        {humanize(role.name)}
                      </Link>
                      <span className="block text-xs leading-4 text-muted">{role.userCount === 1 ? "1 user" : `${role.userCount} users`}</span>
                    </span>
                  </span>
                  <ActiveBadge active={role.isActive} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}

export default function Page() {
  return (
    <RequirePermission permission={P.VIEW_ROLES}>
      <PermissionView />
    </RequirePermission>
  );
}
