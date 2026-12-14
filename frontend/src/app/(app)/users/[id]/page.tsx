"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Ban, CalendarDays, CircleCheck, Clock, Hourglass, KeyRound, Mail, Pencil, Phone, ShieldCheck, Trash2, UserCheck, UserRound, UsersRound } from "lucide-react";
import { RequirePermission, useAuth } from "@/components/auth/AuthProvider";
import { Avatar } from "@/components/ui/Avatar";
import { ActiveBadge, PermissionBadge, UserStatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, Detail, Note } from "@/components/ui/Card";
import { IconCircle } from "@/components/ui/IconCircle";
import { DetailSkeleton } from "@/components/ui/Skeleton";
import { PageHeader } from "@/components/ui/PageHeader";
import { ErrorState } from "@/components/ui/States";
import { useToast } from "@/components/ui/Toast";
import { ApproveUserForm } from "@/components/users/ApproveUserForm";
import { UserForm } from "@/components/users/UserForm";
import { useUserActions } from "@/components/users/useUserActions";
import { api, errorMessage } from "@/lib/api";
import { formatDate, formatDateTime, humanize } from "@/lib/format";
import { P, isBelow, topTier } from "@/lib/permissions";
import type { Role, User } from "@/lib/types";

function UserView() {
  const id = Number(useParams<{ id: string }>().id);
  const router = useRouter();
  const toast = useToast();
  const { user: me, can } = useAuth();
  const canManage = can(P.MANAGE_USERS);
  const canViewRoles = can(P.VIEW_ROLES);

  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState("");
  const [roles, setRoles] = useState<Role[]>([]);
  const [editing, setEditing] = useState(false);
  const [approving, setApproving] = useState(false);

  const load = useCallback(async () => {
    try {
      setUser((await api<{ user: User }>(`/admin/users/${id}`)).user);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!canViewRoles) return;
    api<{ roles: Role[] }>("/admin/roles")
      .then((res) => setRoles(res.roles))
      .catch(() => {});
  }, [canViewRoles]);

  const actions = useUserActions(load);

  if (error) {
    return (
      <>
        <PageHeader icon={UserRound} title="User" back={{ href: "/users", label: "Users" }} />
        <Card>
          <ErrorState message={error} onRetry={load} />
        </Card>
      </>
    );
  }
  if (!user) return <DetailSkeleton label="Loading user" />;

  const isSelf = user.id === me.id;
  // accounts at or above your level are managed from higher up (your own details stay yours)
  const manageable = canManage && (isSelf || isBelow(topTier(user.roles), me.tier));
  const permissions = user.permissions ?? [];

  return (
    <>
      <PageHeader
        icon={UserRound}
        title={user.fullName}
        subtitle={isSelf ? "This is your own account." : user.email}
        back={{ href: "/users", label: "Users" }}
        actions={
          manageable && (
            <>
              <Button variant="secondary" icon={Pencil} onClick={() => setEditing(true)}>
                Edit
              </Button>
              {!isSelf &&
                (user.status === "active" ? (
                  <Button variant="secondary" icon={Ban} onClick={() => actions.deactivate(user)}>
                    Deactivate
                  </Button>
                ) : user.status === "pending" ? (
                  <Button icon={UserCheck} onClick={() => setApproving(true)}>
                    Approve
                  </Button>
                ) : (
                  <Button variant="secondary" icon={CircleCheck} onClick={() => actions.activate(user)}>
                    Activate
                  </Button>
                ))}
              {!isSelf && (
                <Button variant="dangerOutline" icon={Trash2} onClick={() => actions.remove(user, () => router.replace("/users"))}>
                  Delete
                </Button>
              )}
            </>
          )
        }
      />

      {user.status === "pending" && (
        <Note icon={Hourglass} tone="warning" className="mb-4">
          This account is waiting for approval. The person cannot log in until someone approves it.
        </Note>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <Card className="self-start p-6">
          <div className="flex flex-col items-center text-center">
            <Avatar name={user.fullName} size="lg" />
            <p className="mt-4 text-lg font-semibold text-ink">{user.fullName}</p>
            <div className="mt-2">
              <UserStatusBadge status={user.status} />
            </div>
          </div>
          <dl className="mt-6 space-y-4 border-t border-line pt-6">
            <Detail icon={Mail} label="Email">{user.email}</Detail>
            <Detail icon={Phone} label="Phone">{user.phone ?? "Not provided"}</Detail>
            <Detail icon={CalendarDays} label="Joined">{formatDate(user.createdAt)}</Detail>
            <Detail icon={Clock} label="Last login">{user.lastLoginAt ? formatDateTime(user.lastLoginAt) : "Never logged in"}</Detail>
          </dl>
        </Card>

        <div className="space-y-4">
          <Card className="p-6">
            <CardHeader
              icon={ShieldCheck}
              title="Roles"
              hint={user.status === "pending" ? "What this person signed up as. You can change it when you approve." : "What this account is allowed to be."}
            />
            {user.roles.length === 0 ? (
              <p className="mt-4 text-sm text-muted">No role assigned, so this account cannot do anything yet.</p>
            ) : (
              <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                {user.roles.map((role) => (
                  <li key={role.id} className="flex items-center justify-between gap-3 rounded-full bg-subtle py-2 pr-2 pl-2">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <IconCircle icon={ShieldCheck} size="md" tone="surface" />
                      {canViewRoles ? (
                        <Link href={`/roles/${role.id}`} className="truncate text-sm font-semibold text-ink hover:text-brand-strong">
                          {humanize(role.name)}
                        </Link>
                      ) : (
                        <span className="truncate text-sm font-semibold text-ink">{humanize(role.name)}</span>
                      )}
                    </span>
                    <ActiveBadge active={role.isActive} />
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-6">
            <CardHeader
              icon={UsersRound}
              title="Branch"
              hint={user.branchName ? `Works at ${user.branchName}.` : "Not at a branch: head office, or a customer."}
            />
          </Card>

          <Card className="p-6">
            <CardHeader icon={KeyRound} title="Permissions" hint={`${permissions.length} in total, added up from the active roles above.`} />
            {permissions.length === 0 ? (
              <p className="mt-4 text-sm text-muted">None.</p>
            ) : (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {permissions.map((name) => (
                  <PermissionBadge key={name} name={name} />
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      <ApproveUserForm
        open={approving}
        userId={user.id}
        roles={roles}
        onClose={() => setApproving(false)}
        onApproved={(approved) => {
          toast.success(`${approved.fullName} was approved and can now log in`);
          setApproving(false);
          load();
        }}
      />

      <UserForm
        open={editing}
        userId={user.id}
        roles={roles}
        onClose={() => setEditing(false)}
        onSaved={(saved) => {
          toast.success(`${saved.fullName} was updated`);
          setEditing(false);
          load();
        }}
      />
    </>
  );
}

export default function Page() {
  return (
    <RequirePermission permission={P.VIEW_USERS}>
      <UserView />
    </RequirePermission>
  );
}
