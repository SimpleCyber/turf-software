import { CreditCard, IndianRupee, Calendar, Loader2, Save } from "lucide-react";
import { SuperSettings } from "@/services/superAdminService";

interface GlobalConfigFormProps {
  settings: SuperSettings;
  setSettings: (settings: SuperSettings) => void;
  onSubmit: (e: React.FormEvent) => void;
  savingSettings: boolean;
}

export default function GlobalConfigForm({
  settings,
  setSettings,
  onSubmit,
  savingSettings,
}: GlobalConfigFormProps) {
  return (
    <div className="bg-white dark:bg-zinc-900 rounded-[2.5rem] p-8 shadow-sm border border-zinc-100 dark:border-zinc-800">
      <h2 className="text-xl font-bold text-zinc-900 dark:text-white mb-6 flex items-center gap-2">
        <CreditCard className="w-5 h-5 text-lime-500" />
        Global Config
      </h2>
      <form onSubmit={onSubmit} className="space-y-6">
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
  );
}
