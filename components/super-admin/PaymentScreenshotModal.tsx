import { X, Loader2, Check } from "lucide-react";

interface PaymentScreenshotModalProps {
  selectedScreenshot: { adminId: string; url: string };
  onClose: () => void;
  onApprove: (adminId: string) => void;
  updatingAdmin: string | null;
}

export default function PaymentScreenshotModal({
  selectedScreenshot,
  onClose,
  onApprove,
  updatingAdmin,
}: PaymentScreenshotModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/80 backdrop-blur-sm">
      <div className="bg-white dark:bg-zinc-900 w-full max-w-2xl rounded-[2.5rem] overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
        <div className="p-8 border-b border-zinc-100 dark:border-zinc-800 flex justify-between items-center">
          <h3 className="text-xl font-bold text-zinc-900 dark:text-white">
            Payment Screenshot
          </h3>
          <button
            onClick={onClose}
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
            onClick={onClose}
            className="flex-1 py-4 bg-white dark:bg-zinc-900 text-zinc-500 font-bold rounded-2xl border border-zinc-200 dark:border-zinc-700 active:scale-95 transition-all"
          >
            Reject
          </button>
          <button
            onClick={() => onApprove(selectedScreenshot.adminId)}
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
  );
}
