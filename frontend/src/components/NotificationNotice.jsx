"use client";

import { useEffect } from "react";
import { AlertCircle, X } from "lucide-react";

export default function NotificationNotice({ notice, onClose }) {
    useEffect(() => {
        if (!notice) return;

        const timer = setTimeout(() => {
            onClose();
        }, 4000);

        return () => clearTimeout(timer);
    }, [notice, onClose]);

    if (!notice) return null;

    return (
        <div className="fixed right-5 top-5 z-[200] w-[360px] max-w-[90vw] animate-in slide-in-from-right duration-300">
            <div className="flex items-start gap-3 rounded-2xl border border-violet-500/30 bg-[#171622] p-4 shadow-2xl shadow-purple-950/50">

                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-500/20 text-violet-300">
                    <AlertCircle size={22} />
                </div>

                <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-white">
                        {notice.title}
                    </p>

                    <p className="mt-1 text-xs leading-5 text-zinc-300">
                        {notice.message}
                    </p>

                    <p className="mt-2 text-[10px] text-violet-300">
                        GrowthQuest Community
                    </p>
                </div>

                <button
                    onClick={onClose}
                    className="text-zinc-500 hover:text-white"
                    aria-label="Close message"
                >
                    <X size={18} />
                </button>
            </div>
        </div>
    );
}