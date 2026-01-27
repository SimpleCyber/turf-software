import { UserPlus, Loader2 } from "lucide-react";

interface AddAdminFormProps {
  newAdminEmail: string;
  setNewAdminEmail: (email: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  addingAdmin: boolean;
}

export default function AddAdminForm({
  newAdminEmail,
  setNewAdminEmail,
  onSubmit,
  addingAdmin,
}: AddAdminFormProps) {
  return (
    <div className="bg-white dark:bg-zinc-900 rounded-[2.5rem] p-8 shadow-sm border border-zinc-100 dark:border-zinc-800">
      <h2 className="text-xl font-bold text-zinc-900 dark:text-white mb-6 flex items-center gap-2">
        <UserPlus className="w-5 h-5 text-lime-500" />
        Add New Admin
      </h2>
      <form onSubmit={onSubmit} className="space-y-4">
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
  );
}
