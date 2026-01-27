import { ShieldCheck } from "lucide-react";

export default function SuperAdminHeader() {
  return (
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
  );
}
