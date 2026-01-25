"use client";

import { User, Camera, Mail, Phone } from "lucide-react";

export default function ProfileView() {
  return (
    <main className="max-w-md mx-auto px-5 pt-12 h-screen overflow-y-auto no-scrollbar pb-32">
      <div className="flex flex-col items-center">
        <div className="relative mb-8">
          <div className="w-40 h-40 rounded-[56px] bg-gradient-to-tr from-[#d9f99d] to-lime-500 p-1.5 shadow-2xl rotate-3">
            <div className="w-full h-full rounded-[48px] bg-white dark:bg-zinc-900 flex items-center justify-center overflow-hidden">
              <User className="w-20 h-20 text-zinc-200" />
            </div>
          </div>
          <button className="absolute bottom-2 -right-2 w-12 h-12 bg-white dark:bg-zinc-800 rounded-2xl shadow-xl flex items-center justify-center border-4 border-[#f8fafc] dark:border-zinc-950 transition-transform active:scale-90">
            <Camera className="w-5 h-5 text-zinc-900 dark:text-white" />
          </button>
        </div>
        <h2 className="text-3xl font-black text-zinc-900 dark:text-white mb-1">
          Satyam Yadav
        </h2>
        <p className="text-xs font-bold text-zinc-400 uppercase tracking-[0.2em] mb-12">
          Premium Member
        </p>
        <div className="w-full space-y-4">
          <ProfileInfoCard
            label="Email Address"
            value="satyamyadav9uv@gmail.com"
            icon={<Mail className="w-5 h-5 text-zinc-400" />}
          />
          <ProfileInfoCard
            label="Phone Number"
            value="+91 999 999 9999"
            icon={<Phone className="w-5 h-5 text-zinc-400" />}
          />
        </div>
        <button className="mt-12 w-full py-6 rounded-[32px] text-xs font-black uppercase tracking-widest text-red-500 bg-red-50 dark:bg-red-900/10 border border-red-100 dark:border-red-900/20 active:scale-95 transition-all">
          Logout
        </button>
      </div>
    </main>
  );
}

function ProfileInfoCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="bg-white dark:bg-zinc-900 p-6 rounded-[32px] flex items-center gap-5 shadow-sm border border-zinc-100 dark:border-zinc-800">
      <div className="w-12 h-12 bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl flex items-center justify-center">
        {icon}
      </div>
      <div>
        <p className="text-[8px] font-bold text-zinc-400 uppercase tracking-widest mb-0.5">
          {label}
        </p>
        <p className="font-black text-zinc-900 dark:text-white">{value}</p>
      </div>
    </div>
  );
}
