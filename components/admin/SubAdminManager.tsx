"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Mail,
  MessageCircle,
  Phone,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  getSubAdmins,
  inviteSubAdmin,
  removeSubAdmin,
  updateSubAdmin,
  type SerializedInvite,
  type SerializedMember,
} from "@/services/adminService";
import type { SubAdminPermissions } from "@/types/firebase";

interface SubAdminManagerProps {
  turfId: string;
  turfName: string;
  embedded?: boolean;
}

type ConfigurablePermissionKey = Exclude<
  keyof SubAdminPermissions,
  "canManageSubAdmins"
>;

const PERMISSION_OPTIONS: {
  key: ConfigurablePermissionKey;
  label: string;
  description: string;
}[] = [
  {
    key: "canViewBookings",
    label: "View Bookings",
    description: "See booking lists & schedule calendar",
  },
  {
    key: "canManageBookings",
    label: "Manage Bookings",
    description: "Approve, reject, collect balance, or create walk-ins",
  },
  {
    key: "canManageCourts",
    label: "Manage Courts",
    description: "Add, edit, toggle, or delete turf courts",
  },
  {
    key: "canViewPayments",
    label: "View Payments",
    description: "View payment screenshots & revenue totals",
  },
  {
    key: "canManageQrUpi",
    label: "Manage QR & UPI",
    description: "Edit UPI ID, QR code image, and advance fee",
  },
  {
    key: "canViewAnalytics",
    label: "View Analytics",
    description: "Access booking & daily/monthly/yearly stats",
  },
  {
    key: "canManageSettings",
    label: "Manage Settings",
    description: "Edit venue profile, hours, pricing & photos",
  },
];

const DEFAULT_SUBADMIN_PERMISSIONS: SubAdminPermissions = {
  canViewBookings: true,
  canManageBookings: true,
  canManageCourts: true,
  canViewPayments: false,
  canManageQrUpi: false,
  canViewAnalytics: false,
  canManageSettings: false,
  canManageSubAdmins: false,
};

function sanitizeClientPermissions(
  perms: SubAdminPermissions,
): SubAdminPermissions {
  return {
    canViewBookings: Boolean(perms.canViewBookings),
    canManageBookings: Boolean(perms.canManageBookings),
    canManageCourts: Boolean(perms.canManageCourts),
    canViewPayments: Boolean(perms.canViewPayments),
    canManageQrUpi: Boolean(perms.canManageQrUpi),
    canViewAnalytics: Boolean(perms.canViewAnalytics),
    canManageSettings: Boolean(perms.canManageSettings),
    // Sub-admins may never receive `canManageSubAdmins`.
    canManageSubAdmins: false,
  };
}

/**
 * Granular Sub-Admin RBAC manager (`turf_admin` only).
 * Lists existing members + pending email invites, supports inviting new sub-admins
 * with tailored permission checkboxes, toggling permissions/active state, and revoking access.
 */
export default function SubAdminManager({
  turfId,
  turfName,
  embedded = false,
}: SubAdminManagerProps) {
  const [members, setMembers] = useState<SerializedMember[]>([]);
  const [invites, setInvites] = useState<SerializedInvite[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Invite form state (email-only simplified invite)
  const [email, setEmail] = useState("");
  const [inviting, setInviting] = useState(false);

  // Per-target busy state and delete confirmation modal
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [confirmRemoval, setConfirmRemoval] = useState<
    | { kind: "member"; member: SerializedMember }
    | { kind: "invite"; invite: SerializedInvite }
    | null
  >(null);

  const loadTeam = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
    }
    setError(null);
    try {
      const data = await getSubAdmins(turfId);
      setMembers(data.members ?? []);
      setInvites(data.invites ?? []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load team members.",
      );
    } finally {
      setLoading(false);
    }
  }, [turfId]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve()
      .then(() => {
        if (!cancelled) {
          return loadTeam();
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [loadTeam]);

  useEffect(() => {
    if (!confirmRemoval) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busyKey) {
        setConfirmRemoval(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmRemoval, busyKey]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Enter a valid email address for the sub-admin.");
      return;
    }

    setInviting(true);
    try {
      const result = await inviteSubAdmin(turfId, {
        email: trimmedEmail,
        permissions: sanitizeClientPermissions(DEFAULT_SUBADMIN_PERMISSIONS),
      });

      if (result.kind === "member") {
        setNotice(`${result.member.email} added as a Sub-Admin.`);
      } else {
        setNotice(
          `Pending invite created for ${result.invite.email}. They will gain access after signing in with Google.`,
        );
      }

      setEmail("");
      await loadTeam(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to invite sub-admin.",
      );
    } finally {
      setInviting(false);
    }
  };

  const handleToggleMemberPermission = async (
    member: SerializedMember,
    key: ConfigurablePermissionKey,
  ) => {
    const keyId = `member:${member.uid}`;
    setBusyKey(keyId);
    setError(null);
    setNotice(null);

    const nextPermissions = sanitizeClientPermissions({
      ...member.permissions,
      [key]: !member.permissions[key],
    });

    try {
      const res = await updateSubAdmin(turfId, {
        targetUid: member.uid,
        permissions: nextPermissions,
      });
      if (res.kind === "member") {
        setMembers((prev) =>
          prev.map((m) => (m.uid === member.uid ? res.member : m)),
        );
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update permissions.",
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleMemberActive = async (member: SerializedMember) => {
    const keyId = `member:${member.uid}`;
    setBusyKey(keyId);
    setError(null);
    try {
      const res = await updateSubAdmin(turfId, {
        targetUid: member.uid,
        isActive: !member.isActive,
      });
      if (res.kind === "member") {
        setMembers((prev) =>
          prev.map((m) => (m.uid === member.uid ? res.member : m)),
        );
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update member status.",
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleInvitePermission = async (
    invite: SerializedInvite,
    key: ConfigurablePermissionKey,
  ) => {
    const keyId = `invite:${invite.email}`;
    setBusyKey(keyId);
    setError(null);

    const nextPermissions = sanitizeClientPermissions({
      ...invite.permissions,
      [key]: !invite.permissions[key],
    });

    try {
      const res = await updateSubAdmin(turfId, {
        targetEmail: invite.email,
        permissions: nextPermissions,
      });
      if (res.kind === "invite") {
        setInvites((prev) =>
          prev.map((inv) => (inv.email === invite.email ? res.invite : inv)),
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to update invite permissions.",
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleConfirmRemoval = async () => {
    if (!confirmRemoval) return;
    const keyId =
      confirmRemoval.kind === "member"
        ? `member:${confirmRemoval.member.uid}`
        : `invite:${confirmRemoval.invite.email}`;
    setBusyKey(keyId);
    setError(null);
    setNotice(null);

    try {
      if (confirmRemoval.kind === "member") {
        await removeSubAdmin(turfId, {
          targetUid: confirmRemoval.member.uid,
        });
        setMembers((prev) =>
          prev.filter((m) => m.uid !== confirmRemoval.member.uid),
        );
        setNotice(`Removed ${confirmRemoval.member.email}.`);
      } else {
        await removeSubAdmin(turfId, {
          targetEmail: confirmRemoval.invite.email,
        });
        setInvites((prev) =>
          prev.filter((inv) => inv.email !== confirmRemoval.invite.email),
        );
        setNotice(`Revoked invite for ${confirmRemoval.invite.email}.`);
      }
      setConfirmRemoval(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to remove sub-admin.",
      );
    } finally {
      setBusyKey(null);
    }
  };

  const primaryOwner = members.find((m) => m.role === "turf_admin");
  const subAdmins = members.filter((m) => m.role === "sub_admin");

  return (
    <div
      className={
        embedded
          ? "space-y-5"
          : "flex-1 overflow-y-auto no-scrollbar pt-6 pb-24 lg:pb-10 px-4 sm:px-6 space-y-6"
      }
    >
      {!embedded && (
        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-zinc-900 dark:text-white leading-tight">
            Sub-Admin Team & Permissions
          </h2>
          <p className="text-xs font-bold text-zinc-600 dark:text-zinc-300 mt-1">
            Grant staff granular permissions for {turfName}. Sub-admins can never
            manage other sub-admins or billing.
          </p>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 flex items-center gap-2.5 text-xs font-bold text-red-800 dark:text-red-200"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="p-4 rounded-2xl bg-lime-50 dark:bg-lime-900/20 border border-lime-300 dark:border-lime-800 flex items-center gap-2.5 text-xs font-bold text-lime-900 dark:text-lime-200"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      {/* Invite Sub-Admin Form */}
      <section
        aria-labelledby="invite-subadmin-heading"
        className="bg-white dark:bg-zinc-900 rounded-[28px] p-5 sm:p-7 border border-zinc-200 dark:border-zinc-800 shadow-sm space-y-5"
      >
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#d9f99d] flex items-center justify-center shrink-0">
            <UserPlus className="w-5 h-5 text-zinc-950" aria-hidden="true" />
          </div>
          <div>
            <h3
              id="invite-subadmin-heading"
              className="text-base font-black text-zinc-900 dark:text-white"
            >
              Invite Sub-Admin
            </h3>
            <p className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
              Existing users get immediate access; new users claim access on
              Google sign-in.
            </p>
          </div>
        </div>

        <form
          onSubmit={(e) => void handleInvite(e)}
          className="flex flex-col sm:flex-row sm:items-end gap-3"
        >
          <div className="flex-1">
            <label
              htmlFor="subadmin-email"
              className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1"
            >
              Staff Email Address *
            </label>
            <input
              id="subadmin-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="staff@example.com"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-sm font-bold text-zinc-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
            />
          </div>

          <button
            type="submit"
            disabled={inviting}
            className="min-h-[44px] shrink-0 px-6 py-2.5 rounded-2xl bg-[#d9f99d] hover:bg-lime-300 text-zinc-950 text-xs font-black uppercase tracking-wider inline-flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-all disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-700"
          >
            {inviting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Inviting...</span>
              </>
            ) : (
              <>
                <UserPlus className="w-4 h-4" aria-hidden="true" />
                <span>Invite Sub-Admin</span>
              </>
            )}
          </button>
        </form>
      </section>

      {/* Existing Members & Pending Invites */}
      <section
        aria-labelledby="team-members-heading"
        className="bg-white dark:bg-zinc-900 rounded-[28px] p-5 sm:p-7 border border-zinc-200 dark:border-zinc-800 shadow-sm space-y-5"
      >
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5 text-zinc-900 dark:text-white" aria-hidden="true" />
          </div>
          <div>
            <h3
              id="team-members-heading"
              className="text-base font-black text-zinc-900 dark:text-white"
            >
              Active Members & Pending Invites
            </h3>
            <p className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
              {subAdmins.length} sub-admins • {invites.length} pending invites
            </p>
          </div>
        </div>

        {loading ? (
          <div className="space-y-3" aria-busy="true">
            <div className="h-20 rounded-2xl bg-zinc-100 dark:bg-zinc-800 animate-pulse" />
            <div className="h-28 rounded-2xl bg-zinc-100 dark:bg-zinc-800 animate-pulse" />
          </div>
        ) : (
          <div className="space-y-4">
            {subAdmins.length === 0 && invites.length === 0 ? (
              <p className="p-6 rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-700 text-center text-xs font-bold text-zinc-600 dark:text-zinc-300">
                No sub-admins or pending invites yet. Use the form above to add
                your first staff member.
              </p>
            ) : (
              <>
                {subAdmins.map((member) => {
                  const busy = busyKey === `member:${member.uid}`;
                  return (
                    <article
                      key={member.uid}
                      className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-200 dark:border-zinc-800 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          {member.photoURL ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={member.photoURL}
                              alt={member.name}
                              className="w-10 h-10 rounded-xl object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-xl bg-zinc-200 dark:bg-zinc-700 flex items-center justify-center text-sm font-black text-zinc-800 dark:text-zinc-200 shrink-0 uppercase">
                              {(member.name || "S").charAt(0)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="text-sm font-black text-zinc-900 dark:text-white truncate">
                                {member.name}
                              </h4>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[11px] font-black uppercase ${
                                  member.isActive
                                    ? "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-900 dark:text-emerald-300"
                                    : "bg-zinc-200 dark:bg-zinc-700 text-zinc-800 dark:text-zinc-200"
                                }`}
                              >
                                {member.isActive ? "Active" : "Paused"}
                              </span>
                            </div>
                            <p className="text-xs font-medium text-zinc-600 dark:text-zinc-300 break-all">
                              {member.email}
                            </p>
                            <p className="text-xs font-bold text-zinc-700 dark:text-zinc-200 mt-0.5">
                              {member.phone || "No phone number"}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {member.phone && (
                            <>
                              <a
                                href={`tel:${member.phone}`}
                                aria-label={`Call ${member.name}`}
                                title={`Call ${member.phone}`}
                                className="min-w-[40px] min-h-[40px] rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center"
                              >
                                <Phone className="w-4 h-4" aria-hidden="true" />
                              </a>
                              <a
                                href={`https://wa.me/${member.phone.replace(/\D/g, "").length === 10 ? `91${member.phone.replace(/\D/g, "")}` : member.phone.replace(/\D/g, "")}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`Chat on WhatsApp with ${member.name}`}
                                title="WhatsApp Chat"
                                className="min-w-[40px] min-h-[40px] rounded-xl bg-lime-100 dark:bg-lime-900/30 border border-lime-300 dark:border-lime-800 text-lime-900 dark:text-lime-300 hover:opacity-90 flex items-center justify-center"
                              >
                                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                              </a>
                            </>
                          )}
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleToggleMemberActive(member)}
                            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs font-black text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
                          >
                            {member.isActive ? "Pause Access" : "Activate"}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            aria-label={`Remove ${member.email}`}
                            onClick={() =>
                              setConfirmRemoval({ kind: "member", member })
                            }
                            className="min-h-[44px] min-w-[44px] px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-900/20 inline-flex items-center justify-center disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}

                {invites.map((invite) => {
                  const busy = busyKey === `invite:${invite.email}`;
                  return (
                    <article
                      key={invite.email}
                      className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <Mail
                              className="w-4 h-4 text-amber-800 dark:text-amber-300 shrink-0"
                              aria-hidden="true"
                            />
                            <h4 className="text-sm font-black text-zinc-900 dark:text-white break-all">
                              {invite.email}
                            </h4>
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-black uppercase bg-amber-200 dark:bg-amber-900/50 text-amber-950 dark:text-amber-200">
                              Pending Sign-in
                            </span>
                          </div>
                          {(invite.name || invite.phone) && (
                            <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300 mt-0.5">
                              {[invite.name, invite.phone]
                                .filter(Boolean)
                                .join(" • ")}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {invite.phone && (
                            <>
                              <a
                                href={`tel:${invite.phone}`}
                                aria-label={`Call ${invite.name || invite.email}`}
                                title={`Call ${invite.phone}`}
                                className="min-w-[40px] min-h-[40px] rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center"
                              >
                                <Phone className="w-4 h-4" aria-hidden="true" />
                              </a>
                              <a
                                href={`https://wa.me/${invite.phone.replace(/\D/g, "").length === 10 ? `91${invite.phone.replace(/\D/g, "")}` : invite.phone.replace(/\D/g, "")}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`Chat on WhatsApp with ${invite.name || invite.email}`}
                                title="WhatsApp Chat"
                                className="min-w-[40px] min-h-[40px] rounded-xl bg-lime-100 dark:bg-lime-900/30 border border-lime-300 dark:border-lime-800 text-lime-900 dark:text-lime-300 hover:opacity-90 flex items-center justify-center"
                              >
                                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                              </a>
                            </>
                          )}
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              setConfirmRemoval({ kind: "invite", invite })
                            }
                            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs font-black text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-900/20 inline-flex items-center gap-1.5 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                            <span>Revoke</span>
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </>
            )}
          </div>
        )}
      </section>

      {confirmRemoval && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[120] flex items-center justify-center p-4"
          role="presentation"
          onClick={() => !busyKey && setConfirmRemoval(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="remove-subadmin-title"
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-zinc-900 w-full max-w-sm rounded-3xl p-6 shadow-2xl border border-zinc-200 dark:border-zinc-800 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <h3
                id="remove-subadmin-title"
                className="text-lg font-black text-zinc-900 dark:text-white"
              >
                {confirmRemoval.kind === "member"
                  ? "Remove Sub-Admin"
                  : "Revoke Invite"}
              </h3>
              <button
                type="button"
                onClick={() => setConfirmRemoval(null)}
                disabled={Boolean(busyKey)}
                aria-label="Close confirmation dialog"
                className="min-h-[44px] min-w-[44px] rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center"
              >
                <X className="w-4 h-4 text-zinc-700 dark:text-zinc-200" />
              </button>
            </div>

            <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300 leading-relaxed">
              {confirmRemoval.kind === "member"
                ? `Remove ${confirmRemoval.member.email} from ${turfName}? They will immediately lose admin access.`
                : `Revoke pending invite for ${confirmRemoval.invite.email}?`}
            </p>

            <div className="flex gap-2.5">
              <button
                type="button"
                disabled={Boolean(busyKey)}
                onClick={() => setConfirmRemoval(null)}
                className="flex-1 min-h-[44px] rounded-2xl bg-zinc-100 dark:bg-zinc-800 text-xs font-black uppercase text-zinc-800 dark:text-zinc-200"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={Boolean(busyKey)}
                onClick={() => void handleConfirmRemoval()}
                className="flex-1 min-h-[44px] rounded-2xl bg-red-600 hover:bg-red-700 text-xs font-black uppercase text-white inline-flex items-center justify-center gap-1.5"
              >
                {busyKey ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <span>Confirm</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
