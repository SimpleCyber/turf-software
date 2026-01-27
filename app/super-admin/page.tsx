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
import { Loader2 } from "lucide-react";
import SuperAdminHeader from "@/components/super-admin/SuperAdminHeader";
import GlobalConfigForm from "@/components/super-admin/GlobalConfigForm";
import AddAdminForm from "@/components/super-admin/AddAdminForm";
import AdminTable from "@/components/super-admin/AdminTable";
import PaymentScreenshotModal from "@/components/super-admin/PaymentScreenshotModal";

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
        <SuperAdminHeader />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <section className="lg:col-span-1 space-y-6">
            <GlobalConfigForm
              settings={settings}
              setSettings={setSettings}
              onSubmit={handleUpdateSettings}
              savingSettings={savingSettings}
            />
            <AddAdminForm
              newAdminEmail={newAdminEmail}
              setNewAdminEmail={setNewAdminEmail}
              onSubmit={handleAddAdmin}
              addingAdmin={addingAdmin}
            />
          </section>

          <section className="lg:col-span-2 space-y-6">
            <AdminTable
              admins={admins}
              currentMonthStr={currentMonthStr}
              updatingAdmin={updatingAdmin}
              onViewScreenshot={(adminId, url) =>
                setSelectedScreenshot({ adminId, url })
              }
              onUpdatePayment={handleUpdatePayment}
              onToggleBlock={handleToggleBlock}
              onRemoveAdmin={handleRemoveAdmin}
            />
          </section>
        </div>
      </div>

      {selectedScreenshot && (
        <PaymentScreenshotModal
          selectedScreenshot={selectedScreenshot}
          onClose={() => setSelectedScreenshot(null)}
          onApprove={handleApproveUnblock}
          updatingAdmin={updatingAdmin}
        />
      )}
    </div>
  );
}
