"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Activity, ArrowRight, Ban, CalendarDays, Check, CircleCheck, Hash, Info, KeyRound, Layers, Lock, Pencil, ShieldCheck, Trash2, UserCog, UsersRound } from "lucide-react";
import { RequirePermission, useAuth } from "@/components/auth/AuthProvider";
import { groupByModule } from "@/components/roles/PermissionMatrix";
import { RoleForm } from "@/components/roles/RoleForm";
import { useRoleActions } from "@/components/roles/useRoleActions";
import { ActiveBadge, RoleTypeBadge, TierBadge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card, CardHeader, Detail, Note } from "@/components/ui/Card";
import { IconCircle } from "@/components/ui/IconCircle";
import { DetailSkeleton } from "@/components/ui/Skeleton";
import { PageHeader } from "@/components/ui/PageHeader";
import { ErrorState } from "@/components/ui/States";
import { useToast } from "@/components/ui/Toast";
import { api, errorMessage } from "@/lib/api";
import { formatDate, humanize } from "@/lib/format";
import { moduleIcon } from "@/lib/moduleIcons";
import { P, isBelow } from "@/lib/permissions";
import type { Permission, Role } from "@/lib/types";

function RoleView() {
  const id = Number(useParams<{ id: string }>().id);
  const router = useRouter();
  const toast = useToast();
  const { user: me, can } = useAuth();

  const [data, setData] = useState<{ role: Role; permissions: Permission[] } | null>(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await api<{ role: Role; permissions: Permission[] }>(`/admin/roles/${id}`));
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const actions = useRoleActions(load);

  if (error) {
    return (
      <>
        <PageHeader icon={ShieldCheck} title="Role" back={{ href: "/roles", label: "Roles" }} />
        <Card>
          <ErrorState message={error} onRetry={load} />
        </Card>
      </>
    );
  }
  if (!data) return <DetailSkeleton label="Loading role" />;

  const { role, permissions } = data;

  return (
    <>
      <PageHeader
        icon={ShieldCheck}
        title={humanize(role.name)}
        subtitle={role.description ?? undefined}
        back={{ href: "/roles", label: "Roles" }}
        actions={
          // roles at or above your own level are only for viewing
          can(P.MANAGE_ROLES) && isBelow(role.tier, me.tier) && (
            <>
              <Button variant="secondary" icon={Pencil} onClick={() => setEditing(true)}>
                Edit
              </Button>
              {!role.isActive ? (
                <Button variant="secondary" icon={CircleCheck} onClick={() => actions.activate(role)}>
                  Activate
                </Button>
              ) : (
                !role.isSystem && (
                  <Button variant="secondary" icon={Ban} onClick={() => actions.deactivate(role)}>
                    Deactivate
                  </Button>
                )
              )}
              {!role.isSystem && (
                <Button variant="dangerOutline" icon={Trash2} onClick={() => actions.remove(role, () => router.replace("/roles"))}>
                  Delete
                </Button>
              )}
            </>
          )
        }
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <Card className="self-start p-6">
          <CardHeader icon={Info} title="Details" />
          <dl className="mt-5 space-y-4">
            <Detail icon={Activity} label="Status"><ActiveBadge active={role.isActive} /></Detail>
            <Detail icon={UserCog} label="Level"><TierBadge tier={role.tier} /></Detail>
            <Detail icon={Layers} label="Type"><RoleTypeBadge system={role.isSystem} /></Detail>
            <Detail icon={Hash} label="Code"><code className="rounded-md bg-subtle px-1.5 py-0.5 text-xs">{role.name}</code></Detail>
            <Detail icon={UsersRound} label="Users">{role.userCount}</Detail>
            <Detail icon={KeyRound} label="Permissions">{permissions.length}</Detail>
            <Detail icon={CalendarDays} label="Created">{formatDate(role.createdAt)}</Detail>
          </dl>
          {role.isSystem && (
            <Note icon={Lock} className="mt-5">
              System roles come with the platform. They cannot be renamed, deactivated or deleted.
            </Note>
          )}
          {can(P.VIEW_USERS) && role.userCount > 0 && (
            <ButtonLink href={`/users?roleId=${role.id}`} variant="secondary" size="sm" icon={ArrowRight} className="mt-5">
              See the users with this role
            </ButtonLink>
          )}
        </Card>

        <Card className="p-6">
          <CardHeader icon={KeyRound} title="Permissions" hint="What anyone holding this role is allowed to do." />
          {permissions.length === 0 ? (
            <p className="mt-4 text-sm text-muted">This role grants nothing yet. Edit it to choose permissions.</p>
          ) : (
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {groupByModule(permissions).map(([module, items]) => (
                <div key={module} className="rounded-panel bg-subtle p-4">
                  <div className="flex items-center gap-2.5">
                    <IconCircle icon={moduleIcon(module)} size="md" tone="surface" />
                    <p className="text-sm font-semibold text-ink">{humanize(module)}</p>
                  </div>
                  <ul className="mt-3 space-y-2.5">
                    {items.map((permission) => (
                      <li key={permission.id} className="flex items-start gap-2.5">
                        <IconCircle icon={Check} size="xs" tone="success" className="mt-0.5" />
                        <div>
                          <Link href={`/permissions/${permission.id}`} className="text-sm font-medium text-ink hover:text-brand-strong">
                            {humanize(permission.name)}
                          </Link>
                          {permission.description && <p className="text-xs text-muted">{permission.description}</p>}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <RoleForm
        open={editing}
        roleId={role.id}
        onClose={() => setEditing(false)}
        onSaved={(saved) => {
          toast.success(`${humanize(saved.name)} was updated`);
          setEditing(false);
          load();
        }}
      />
    </>
  );
}

export default function Page() {
  return (
    <RequirePermission permission={P.VIEW_ROLES}>
      <RoleView />
    </RequirePermission>
  );
}
