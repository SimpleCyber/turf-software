import {
  Calendar,
  CheckCircle2,
  XCircle,
  Ban,
  ShieldCheck,
  Eye,
  Loader2,
  Trash2,
} from "lucide-react";
import { User } from "@/types/firebase";

interface AdminTableProps {
  admins: User[];
  currentMonthStr: string;
  updatingAdmin: string | null;
  onViewScreenshot: (adminId: string, url: string) => void;
  onUpdatePayment: (adminId: string) => void;
  onToggleBlock: (adminId: string, isBlocked: boolean) => void;
  onRemoveAdmin: (userId: string) => void;
}

export default function AdminTable({
  admins,
  currentMonthStr,
  updatingAdmin,
  onViewScreenshot,
  onUpdatePayment,
  onToggleBlock,
  onRemoveAdmin,
}: AdminTableProps) {
  return (
    <div className="bg-white dark:bg-zinc-900 rounded-[2.5rem] p-8 shadow-sm border border-zinc-100 dark:border-zinc-800">
      <h2 className="text-xl font-bold text-zinc-900 dark:text-white mb-6 flex items-center gap-2">
        <Calendar className="w-5 h-5 text-lime-500" />
        Turf Administrators
      </h2>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="text-left border-b border-zinc-100 dark:border-zinc-800">
              <th className="pb-4 text-xs font-bold text-zinc-400 uppercase tracking-wider">
                Admin
              </th>
              <th className="pb-4 text-xs font-bold text-zinc-400 uppercase tracking-wider">
                Payment Status
              </th>
              <th className="pb-4 text-xs font-bold text-zinc-400 uppercase tracking-wider">
                Access
              </th>
              <th className="pb-4 text-xs font-bold text-zinc-400 uppercase tracking-wider text-right">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {admins.map((admin) => {
              const isPaid = (admin as any).lastPaidMonth === currentMonthStr;
              const hasPendingRequest =
                (admin as any).unblockRequest?.status === "PENDING";

              return (
                <tr key={admin.id} className="group">
                  <td className="py-6">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center overflow-hidden">
                        {admin.photoURL ? (
                          <img
                            src={admin.photoURL}
                            alt=""
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="font-bold text-zinc-400">
                            {admin.name[0]}
                          </span>
                        )}
                      </div>
                      <div>
                        <p className="font-bold text-zinc-900 dark:text-white leading-tight">
                          {admin.name}
                        </p>
                        <p className="text-xs text-zinc-500 font-medium whitespace-nowrap">
                          {admin.email}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-6">
                    {isPaid ? (
                      <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-bold text-xs bg-emerald-50 dark:bg-emerald-400/10 px-3 py-1.5 rounded-full w-fit">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        PAID
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-rose-600 dark:text-rose-400 font-bold text-xs bg-rose-50 dark:bg-rose-400/10 px-3 py-1.5 rounded-full w-fit">
                        <XCircle className="w-3.5 h-3.5" />
                        UNPAID
                      </span>
                    )}
                  </td>
                  <td className="py-6">
                    <div className="flex flex-col gap-1">
                      {admin.isBlocked ? (
                        <span className="font-bold text-xs text-red-600 flex items-center gap-1">
                          <Ban className="w-3 h-3" />
                          BLOCKED
                        </span>
                      ) : (
                        <span className="font-bold text-xs text-lime-600 flex items-center gap-1">
                          <ShieldCheck className="w-3 h-3" />
                          ACTIVE
                        </span>
                      )}
                      {hasPendingRequest && (
                        <span className="text-[10px] font-black text-lime-500 bg-lime-500/10 px-2 py-0.5 rounded animate-pulse">
                          UNBLOCK REQUESTED
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-6 text-right">
                    <div className="flex items-center justify-end gap-2">
                      {hasPendingRequest && (
                        <button
                          onClick={() =>
                            onViewScreenshot(
                              admin.id,
                              (admin as any).unblockRequest.screenshotUrl,
                            )
                          }
                          className="p-2.5 rounded-xl bg-lime-100 dark:bg-lime-900/30 text-lime-600 dark:text-lime-400 hover:bg-lime-200 transition-all"
                          title="Review Unblock Request"
                        >
                          <Eye className="w-5 h-5" />
                        </button>
                      )}
                      {!isPaid && !hasPendingRequest && (
                        <button
                          onClick={() => onUpdatePayment(admin.id)}
                          disabled={updatingAdmin === admin.id}
                          className="p-2.5 rounded-xl bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-200 transition-all"
                          title="Mark as Paid"
                        >
                          {updatingAdmin === admin.id ? (
                            <Loader2 className="w-5 h-5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="w-5 h-5" />
                          )}
                        </button>
                      )}
                      <button
                        onClick={() => onToggleBlock(admin.id, admin.isBlocked)}
                        disabled={updatingAdmin === admin.id}
                        className={`p-2.5 rounded-xl transition-all ${
                          admin.isBlocked
                            ? "bg-lime-100 dark:bg-lime-900/30 text-lime-600 dark:text-lime-400 hover:bg-lime-200"
                            : "bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 hover:bg-red-200"
                        }`}
                        title={
                          admin.isBlocked ? "Unblock Admin" : "Block Admin"
                        }
                      >
                        {updatingAdmin === admin.id ? (
                          <Loader2 className="w-5 h-5 animate-spin" />
                        ) : admin.isBlocked ? (
                          <ShieldCheck className="w-5 h-5" />
                        ) : (
                          <Ban className="w-5 h-5" />
                        )}
                      </button>
                      <button
                        onClick={() => onRemoveAdmin(admin.id)}
                        disabled={updatingAdmin === admin.id}
                        className="p-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-400 hover:text-red-500 transition-all"
                        title="Remove Admin Role"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
