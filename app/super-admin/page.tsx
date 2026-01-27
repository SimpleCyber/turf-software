"use client";

import { useState, useEffect } from "react";
import {
  getSuperSettings,
  updateSuperSettings,
  getAllAdmins,
  toggleAdminBlock,
  updateAdminPaymentStatus,
  approveUnblockRequest,
  addAdminByEmail,
  removeAdminRole,
  SuperSettings,
} from "@/services/superAdminService";
import { User } from "@/types/firebase";
import {
  ShieldCheck,
  CreditCard,
  Ban,
  CheckCircle2,
  XCircle,
  Save,
  Loader2,
  Calendar,
  IndianRupee,
  Eye,
  Check,
  X,
  UserPlus,
  Trash2,
} from "lucide-react";

export default function SuperAdminDashboard() {
  const [settings, setSettings] = useState<SuperSettings>({
    upiId: "",
    subscriptionFee: 0,
    gracePeriodDays: 3,
  });
  const [admins, setAdmins] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [updatingAdmin, setUpdatingAdmin] = useState<string | null>(null);
  const [selectedScreenshot, setSelectedScreenshot] = useState<{
    adminId: string;
    url: string;
  } | null>(null);
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [addingAdmin, setAddingAdmin] = useState(false);

  useEffect(() => {
    async function fetchData() {
      try {
        const [fetchedSettings, fetchedAdmins] = await Promise.all([
          getSuperSettings(),
          getAllAdmins(),
        ]);
        setSettings(fetchedSettings);
        setAdmins(fetchedAdmins);
      } catch (error) {
        console.error("Error fetching data:", error);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  const handleUpdateSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await updateSuperSettings(settings);
      alert("Settings updated successfully!");
    } catch (error) {
      console.error("Error updating settings:", error);
      alert("Failed to update settings.");
    } finally {
      setSavingSettings(false);
    }
  };

  const handleToggleBlock = async (adminId: string, isBlocked: boolean) => {
    setUpdatingAdmin(adminId);
    try {
      await toggleAdminBlock(adminId, !isBlocked);
      setAdmins(
        admins.map((a) =>
          a.id === adminId ? { ...a, isBlocked: !isBlocked } : a,
        ),
      );
    } catch (error) {
      console.error("Error toggling block:", error);
    } finally {
      setUpdatingAdmin(null);
    }
  };

  const handleUpdatePayment = async (adminId: string) => {
    const currentMonth = new Date().toISOString().slice(0, 7); // YYYY-MM
    setUpdatingAdmin(adminId);
    try {
      await updateAdminPaymentStatus(adminId, currentMonth);
      setAdmins(
        admins.map((a) =>
          a.id === adminId ? ({ ...a, lastPaidMonth: currentMonth } as any) : a,
        ),
      );
    } catch (error) {
      console.error("Error updating payment:", error);
    } finally {
      setUpdatingAdmin(null);
    }
  };

  const handleApproveUnblock = async (adminId: string) => {
    setUpdatingAdmin(adminId);
    try {
      await approveUnblockRequest(adminId);
      setAdmins(
        admins.map((a) =>
          a.id === adminId
            ? ({
                ...a,
                isBlocked: false,
                lastPaidMonth: currentMonthStr,
                unblockRequest: {
                  ...(a as any).unblockRequest,
                  status: "APPROVED",
                },
              } as any)
            : a,
        ),
      );
      setSelectedScreenshot(null);
    } catch (error) {
      console.error("Error approving unblock:", error);
    } finally {
      setUpdatingAdmin(null);
    }
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAdminEmail) return;
    setAddingAdmin(true);
    try {
      const { success, error } = await addAdminByEmail(newAdminEmail);
      if (success) {
        setNewAdminEmail("");
        // Refresh admin list
        const updatedAdmins = await getAllAdmins();
        setAdmins(updatedAdmins);
        alert("Admin added successfully!");
      } else {
        alert(error || "Failed to add admin");
      }
    } catch (error) {
      console.error("Error adding admin:", error);
    } finally {
      setAddingAdmin(false);
    }
  };

  const handleRemoveAdmin = async (userId: string) => {
    if (!confirm("Are you sure you want to remove this admin?")) return;
    setUpdatingAdmin(userId);
    try {
      await removeAdminRole(userId);
      setAdmins(admins.filter((a) => a.id !== userId));
    } catch (error) {
      console.error("Error removing admin:", error);
    } finally {
      setUpdatingAdmin(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 dark:bg-zinc-950">
        <Loader2 className="w-10 h-10 text-lime-500 animate-spin" />
      </div>
    );
  }

  const currentMonthStr = new Date().toISOString().slice(0, 7);

  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-zinc-950 font-sans p-6 lg:p-12">
      <div className="max-w-7xl mx-auto space-y-12">
        {/* Header */}
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <h1 className="text-3xl font-black text-zinc-900 dark:text-white flex items-center gap-3">
              <ShieldCheck className="w-8 h-8 text-lime-500" />
              Super Admin Console
            </h1>
            <p className="text-zinc-500 dark:text-zinc-400 mt-2 font-medium">
              Manage platform settings and turf admin access
            </p>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Settings Section */}
          <section className="lg:col-span-1 space-y-6">
            <div className="bg-white dark:bg-zinc-900 rounded-[2.5rem] p-8 shadow-sm border border-zinc-100 dark:border-zinc-800">
              <h2 className="text-xl font-bold text-zinc-900 dark:text-white mb-6 flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-lime-500" />
                Global Config
              </h2>
              <form onSubmit={handleUpdateSettings} className="space-y-6">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
                    Super Admin UPI ID
                  </label>
                  <input
                    type="text"
                    value={settings.upiId}
                    onChange={(e) =>
                      setSettings({ ...settings, upiId: e.target.value })
                    }
                    className="w-full bg-zinc-50 dark:bg-zinc-800/50 border-none rounded-2xl p-4 font-bold text-zinc-900 dark:text-white focus:ring-2 focus:ring-lime-500 transition-all outline-none"
                    placeholder="upi@bank"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
                    Monthly Fee (₹)
                  </label>
                  <div className="relative">
                    <IndianRupee className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                    <input
                      type="number"
                      value={settings.subscriptionFee}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          subscriptionFee: Number(e.target.value),
                        })
                      }
                      className="w-full bg-zinc-50 dark:bg-zinc-800/50 border-none rounded-2xl p-4 pl-10 font-bold text-zinc-900 dark:text-white focus:ring-2 focus:ring-lime-500 transition-all outline-none"
                      placeholder="500"
                      required
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
                    Block Grace Period (Days)
                  </label>
                  <div className="relative">
                    <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                    <input
                      type="number"
                      value={settings.gracePeriodDays}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          gracePeriodDays: Number(e.target.value),
                        })
                      }
                      className="w-full bg-zinc-50 dark:bg-zinc-800/50 border-none rounded-2xl p-4 pl-10 font-bold text-zinc-900 dark:text-white focus:ring-2 focus:ring-lime-500 transition-all outline-none"
                      placeholder="3"
                      required
                      min="0"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="w-full bg-zinc-900 dark:bg-white text-white dark:text-black font-black py-4 rounded-2xl flex items-center justify-center gap-2 active:scale-95 transition-all disabled:opacity-50"
                >
                  {savingSettings ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <Save className="w-5 h-5" />
                  )}
                  Save Config
                </button>
              </form>
            </div>

            {/* Add Admin Section */}
            <div className="bg-white dark:bg-zinc-900 rounded-[2.5rem] p-8 shadow-sm border border-zinc-100 dark:border-zinc-800">
              <h2 className="text-xl font-bold text-zinc-900 dark:text-white mb-6 flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-lime-500" />
                Add New Admin
              </h2>
              <form onSubmit={handleAddAdmin} className="space-y-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
                    User Email Address
                  </label>
                  <input
                    type="email"
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    className="w-full bg-zinc-50 dark:bg-zinc-800/50 border-none rounded-2xl p-4 font-bold text-zinc-900 dark:text-white focus:ring-2 focus:ring-lime-500 transition-all outline-none"
                    placeholder="admin@example.com"
                    required
                  />
                </div>
                <button
                  type="submit"
                  disabled={addingAdmin}
                  className="w-full bg-lime-500 text-white font-black py-4 rounded-2xl flex items-center justify-center gap-2 active:scale-95 transition-all disabled:opacity-50"
                >
                  {addingAdmin ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <UserPlus className="w-5 h-5" />
                  )}
                  Promote to Admin
                </button>
              </form>
            </div>
          </section>

          {/* Admin List Section */}
          <section className="lg:col-span-2 space-y-6">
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
                      const isPaid =
                        (admin as any).lastPaidMonth === currentMonthStr;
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
                                    setSelectedScreenshot({
                                      adminId: admin.id,
                                      url: (admin as any).unblockRequest
                                        .screenshotUrl,
                                    })
                                  }
                                  className="p-2.5 rounded-xl bg-lime-100 dark:bg-lime-900/30 text-lime-600 dark:text-lime-400 hover:bg-lime-200 transition-all"
                                  title="Review Unblock Request"
                                >
                                  <Eye className="w-5 h-5" />
                                </button>
                              )}
                              {!isPaid && !hasPendingRequest && (
                                <button
                                  onClick={() => handleUpdatePayment(admin.id)}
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
                                onClick={() =>
                                  handleToggleBlock(admin.id, admin.isBlocked)
                                }
                                disabled={updatingAdmin === admin.id}
                                className={`p-2.5 rounded-xl transition-all ${
                                  admin.isBlocked
                                    ? "bg-lime-100 dark:bg-lime-900/30 text-lime-600 dark:text-lime-400 hover:bg-lime-200"
                                    : "bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 hover:bg-red-200"
                                }`}
                                title={
                                  admin.isBlocked
                                    ? "Unblock Admin"
                                    : "Block Admin"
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
                                onClick={() => handleRemoveAdmin(admin.id)}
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
          </section>
        </div>
      </div>

      {/* Screenshot Modal */}
      {selectedScreenshot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/80 backdrop-blur-sm">
          <div className="bg-white dark:bg-zinc-900 w-full max-w-2xl rounded-[2.5rem] overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="p-8 border-b border-zinc-100 dark:border-zinc-800 flex justify-between items-center">
              <h3 className="text-xl font-bold text-zinc-900 dark:text-white">
                Payment Screenshot
              </h3>
              <button
                onClick={() => setSelectedScreenshot(null)}
                className="p-2 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-all"
              >
                <X className="w-6 h-6 text-zinc-400" />
              </button>
            </div>
            <div className="p-8 h-[60vh] overflow-y-auto no-scrollbar">
              <img
                src={selectedScreenshot.url}
                alt="Payment proof"
                className="w-full h-auto rounded-3xl"
              />
            </div>
            <div className="p-8 bg-zinc-50 dark:bg-zinc-800/50 flex gap-4">
              <button
                onClick={() => setSelectedScreenshot(null)}
                className="flex-1 py-4 bg-white dark:bg-zinc-900 text-zinc-500 font-bold rounded-2xl border border-zinc-200 dark:border-zinc-700 active:scale-95 transition-all"
              >
                Reject
              </button>
              <button
                onClick={() => handleApproveUnblock(selectedScreenshot.adminId)}
                disabled={updatingAdmin === selectedScreenshot.adminId}
                className="flex-1 py-4 bg-lime-500 text-white font-black rounded-2xl shadow-lg shadow-lime-500/25 flex items-center justify-center gap-2 active:scale-95 transition-all"
              >
                {updatingAdmin === selectedScreenshot.adminId ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <>
                    <Check className="w-5 h-5" />
                    Approve & Unblock
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
