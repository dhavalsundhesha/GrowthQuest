
"use client";

import { useState, Suspense } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
    LayoutDashboard,
    Target,
    Map,
    Swords,
    BrainCircuit,
    BookOpen,
    Trophy,
    Users,
    Settings,
    Sparkles,
    X,
    Menu,
    LogOut
} from "lucide-react";

const navigation = [
    { name: "Dashboard", href: "/", icon: LayoutDashboard },
    { name: "My Goals", href: "/goals", icon: Target },
    { name: "Roadmap", href: "/roadmap", icon: Map },
    { name: "Daily Missions", href: "/missions", icon: Swords },
    { name: "AI Mentor", href: "/ai-mentor", icon: BrainCircuit },
    { name: "Learning Library", href: "/library", icon: BookOpen },
    { name: "Achievements", href: "/achievements", icon: Trophy },
    { name: "Community", href: "/community", icon: Users }
];

function AppSidebarContent() {
    const router = useRouter();
    const pathname = usePathname();
    const [open, setOpen] = useState(false);

    const goTo = (href) => {
        setOpen(false);
        router.push(href);
    };

    return (
        <>
            {/* Mobile menu button */}
            <button
                onClick={() => setOpen(true)}
                className="fixed left-4 top-4 z-40 rounded-xl border border-white/10 bg-[#15141f] p-3 text-white lg:hidden"
                aria-label="Open menu"
            >
                <Menu size={20} />
            </button>

            {/* Mobile overlay */}
            {open && (
                <button
                    onClick={() => setOpen(false)}
                    className="fixed inset-0 z-40 bg-black/70 lg:hidden"
                    aria-label="Close menu overlay"
                />
            )}

            <aside
                className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-white/10 bg-[#0d0c16] p-5 transition-transform duration-300 ${open ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
                    }`}
            >
                <div className="mb-10 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-600">
                            <Sparkles size={22} />
                        </div>
                        <div>
                            <h1 className="text-lg font-bold tracking-wide">
                                Growth<span className="text-violet-400">Quest</span>
                            </h1>
                            <p className="text-xs text-zinc-500">Level up your life</p>
                        </div>
                    </div>

                    <button
                        onClick={() => setOpen(false)}
                        className="text-zinc-400 lg:hidden"
                        aria-label="Close menu"
                    >
                        <X size={20} />
                    </button>
                </div>

                <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-widest text-zinc-600">
                    Workspace
                </p>

                <nav className="flex-1 space-y-1">
                    {navigation.map((item) => {
                        const Icon = item.icon;
                        const active =
                            item.href === "/"
                                ? pathname === "/"
                                : pathname === item.href ||
                                pathname.startsWith(`${item.href}/`);

                        return (
                            <button
                                key={item.href}
                                onClick={() => goTo(item.href)}
                                className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm transition ${active
                                    ? "bg-violet-600/15 font-semibold text-violet-300"
                                    : "text-zinc-400 hover:bg-white/5 hover:text-white"
                                    }`}
                            >
                                <Icon size={18} />
                                {item.name}
                                {active && (
                                    <span className="ml-auto h-2 w-2 rounded-full bg-violet-400" />
                                )}
                            </button>
                        );
                    })}
                </nav>

                <div className="rounded-2xl border border-violet-500/20 bg-violet-500/10 p-4">
                    <div className="mb-2 flex items-center gap-2 text-violet-300">
                        <Sparkles size={17} />
                        <span className="text-sm font-semibold">AI Mentor</span>
                    </div>
                    <p className="text-xs leading-5 text-zinc-400">
                        Your personal guide is ready to help you grow.
                    </p>
                </div>

                <button
                    onClick={() => goTo("/settings")}
                    className={`mt-5 flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition ${pathname === "/settings"
                        ? "bg-violet-600/15 font-semibold text-violet-300"
                        : "text-zinc-400 hover:bg-white/5 hover:text-white"
                        }`}
                >
                    <Settings size={18} />
                    Settings
                </button>
                <button
                    onClick={() => {
                        localStorage.removeItem("gq_token");
                        localStorage.removeItem("gq_user");
                        sessionStorage.clear();
                        router.replace("/login");
                    }}
                    className="mt-2 flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm text-red-400 transition hover:bg-red-500/10 hover:text-red-300"
                >
                    <LogOut size={18} />
                    Logout
                </button>
            </aside>
        </>
    );
}

export default function AppSidebar() {
    return (
        <Suspense
            fallback={
                <div className="w-[250px] min-h-screen bg-[#0d0b16]" />
            }
        >
            <AppSidebarContent />
        </Suspense>
    );
}