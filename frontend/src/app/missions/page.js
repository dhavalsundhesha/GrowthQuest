
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
    ArrowLeft, Check, Clock3, Flame, RefreshCw,
    Target, Trophy, CalendarDays, Sparkles,
    CircleUserRound, Loader2
} from "lucide-react";


const API_ROOT = (
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"
)
    .replace(/\/+$/, "")
    .replace(/\/api$/, "");

const API = `${API_ROOT}/api`;


const getAuthHeaders = () => {
    const token =
        typeof window !== "undefined"
            ? localStorage.getItem("gq_token")
            : "";

    return {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token || ""}`
    };
};

export default function DailyMissionsPage() {
    const router = useRouter();

    const [missions, setMissions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [updatingTask, setUpdatingTask] = useState(null);

    const loadMissions = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const token = localStorage.getItem("gq_token");

            if (!token) {
                router.push("/login");
                return;
            }

            const response = await fetch(`${API}/scheduler/today`, {
                headers: getAuthHeaders()
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Could not load missions.");
            }

            setMissions(data.tasks || []);
        } catch (err) {
            setError(err.message || "Something went wrong.");
        } finally {
            setLoading(false);
        }
    }, [router]);

    useEffect(() => {
        loadMissions();
    }, [loadMissions]);

    async function completeMission(mission) {
        if (updatingTask || mission.status === "completed") return;

        try {
            setUpdatingTask(mission.taskId);
            setError("");

            const response = await fetch(
                `${API}/goals/${mission.goalId}/tasks/${mission.taskId}/complete`,
                {
                    method: "PATCH",
                    headers: getAuthHeaders()
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Could not complete mission.");
            }

            await loadMissions();
        } catch (err) {
            setError(err.message || "Task completion failed.");
        } finally {
            setUpdatingTask(null);
        }
    }

    const completedCount = missions.filter(
        (mission) => mission.status === "completed"
    ).length;

    const pendingCount = missions.length - completedCount;

    const progress = missions.length
        ? Math.round((completedCount / missions.length) * 100)
        : 0;

    return (
        <main className="min-h-screen bg-[#09090f] px-5 py-8 text-white md:px-10">

            <div className="mx-auto max-w-6xl">

                <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <button
                            onClick={() => router.push("/")}
                            className="rounded-xl border border-white/10 p-3 text-zinc-300 hover:bg-white/5"
                        >
                            <ArrowLeft size={19} />
                        </button>

                        <div>
                            <p className="text-xs text-zinc-500">GrowthQuest / Workspace</p>
                            <h1 className="text-2xl font-bold md:text-3xl">
                                Daily Missions
                            </h1>
                        </div>
                    </div>

                    <button
                        onClick={loadMissions}
                        disabled={loading}
                        className="flex items-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-sm text-zinc-300 hover:bg-white/5 disabled:opacity-50"
                    >
                        <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
                        Refresh
                    </button>
                </header>

                <section className="mb-8 rounded-3xl border border-violet-400/20 bg-gradient-to-br from-[#241747] via-[#17142d] to-[#101827] p-6 md:p-8">
                    <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
                        <div>
                            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-violet-300">
                                <Sparkles size={17} />
                                YOUR DAILY CHALLENGE
                            </div>

                            <h2 className="text-3xl font-bold">
                                Make Today Count!
                            </h2>

                            <p className="mt-2 max-w-lg text-sm leading-6 text-zinc-400">
                                Complete your missions one by one. Every completed task
                                brings you closer to your next level.
                            </p>
                        </div>

                        <div className="flex h-36 w-36 shrink-0 flex-col items-center justify-center self-center rounded-full border-[7px] border-violet-400/30 bg-violet-500/10 md:self-auto">
                            <span className="text-3xl font-bold">{progress}%</span>
                            <span className="text-xs text-zinc-400">Completed</span>
                        </div>
                    </div>

                    <div className="mt-7 h-2 overflow-hidden rounded-full bg-white/10">
                        <div
                            className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-all duration-500"
                            style={{ width: `${progress}%` }}
                        />
                    </div>
                </section>

                <section className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">

                    <div className="rounded-2xl border border-white/10 bg-[#15141f] p-5">
                        <div className="mb-3 flex items-center justify-between">
                            <span className="text-sm text-zinc-400">Total Missions</span>
                            <Target className="text-violet-300" />
                        </div>
                        <p className="text-3xl font-bold">{missions.length}</p>
                        <p className="mt-1 text-xs text-zinc-500">Today's scheduled tasks</p>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-[#15141f] p-5">
                        <div className="mb-3 flex items-center justify-between">
                            <span className="text-sm text-zinc-400">Completed</span>
                            <Trophy className="text-emerald-300" />
                        </div>
                        <p className="text-3xl font-bold">{completedCount}</p>
                        <p className="mt-1 text-xs text-zinc-500">Missions finished</p>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-[#15141f] p-5">
                        <div className="mb-3 flex items-center justify-between">
                            <span className="text-sm text-zinc-400">Remaining</span>
                            <Flame className="text-orange-300" />
                        </div>
                        <p className="text-3xl font-bold">{pendingCount}</p>
                        <p className="mt-1 text-xs text-zinc-500">Missions to complete</p>
                    </div>

                </section>

                {error && (
                    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
                        <span>{error}</span>
                        <button onClick={loadMissions} className="underline">
                            Try again
                        </button>
                    </div>
                )}

                <section className="rounded-2xl border border-white/10 bg-[#15141f] p-5 md:p-7">

                    <div className="mb-6 flex items-center justify-between">
                        <div>
                            <h2 className="text-xl font-bold">Today's Task List</h2>
                            <p className="mt-1 text-xs text-zinc-500">
                                Your personalized learning schedule
                            </p>
                        </div>

                        <CalendarDays className="text-violet-300" size={22} />
                    </div>

                    {loading ? (
                        <div className="flex flex-col items-center justify-center py-16 text-zinc-400">
                            <Loader2 className="mb-3 animate-spin text-violet-400" size={30} />
                            <p className="text-sm">Loading your missions...</p>
                        </div>
                    ) : missions.length === 0 ? (
                        <div className="py-16 text-center">
                            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-500/10 text-violet-300">
                                <Target size={30} />
                            </div>

                            <h3 className="text-lg font-semibold">No Missions Scheduled</h3>

                            <p className="mx-auto mt-2 max-w-sm text-sm text-zinc-500">
                                Create a goal and set your availability to generate
                                your daily missions.
                            </p>

                            <button
                                onClick={() => router.push("/goals")}
                                className="mt-6 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold hover:bg-violet-500"
                            >
                                View My Goals
                            </button>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {missions.map((mission, index) => {
                                const isCompleted = mission.status === "completed";
                                const isUpdating = updatingTask === mission.taskId;

                                return (
                                    <div
                                        key={mission.taskId || index}
                                        className={`flex flex-col gap-4 rounded-xl border p-4 transition sm:flex-row sm:items-center ${isCompleted
                                            ? "border-emerald-500/20 bg-emerald-500/5"
                                            : "border-white/10 bg-white/[0.025] hover:border-violet-400/30"
                                            }`}
                                    >
                                        <div className="flex items-center gap-3 sm:flex-1">
                                            <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${isCompleted
                                                ? "bg-emerald-500/15 text-emerald-300"
                                                : "bg-violet-500/15 text-violet-300"
                                                }`}>
                                                {isCompleted ? <Check size={21} /> : <Target size={21} />}
                                            </div>

                                            <div className="min-w-0">
                                                <p className={`font-semibold ${isCompleted ? "text-emerald-300" : "text-white"
                                                    }`}>
                                                    {mission.taskTitle || mission.title || "Untitled Mission"}
                                                </p>

                                                <p className="mt-1 text-xs text-zinc-500">
                                                    {mission.goalTitle || "Personal Goal"}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-2 text-xs text-zinc-400">
                                            <Clock3 size={15} className="text-violet-300" />
                                            {mission.startTime || "--:--"} – {mission.endTime || "--:--"}
                                        </div>

                                        <button
                                            disabled={isCompleted || isUpdating}
                                            onClick={() => completeMission(mission)}
                                            className={`flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition ${isCompleted
                                                ? "cursor-not-allowed bg-emerald-500/10 text-emerald-300"
                                                : "bg-violet-600 text-white hover:bg-violet-500 disabled:opacity-50"
                                                }`}
                                        >
                                            {isUpdating ? (
                                                <Loader2 size={16} className="animate-spin" />
                                            ) : (
                                                <Check size={16} />
                                            )}

                                            {isCompleted
                                                ? "Completed"
                                                : isUpdating
                                                    ? "Updating..."
                                                    : "Complete Mission"}
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                    )}

                </section>

                <footer className="mt-8 flex items-center justify-center gap-2 border-t border-white/10 py-6 text-xs text-zinc-600">
                    <CircleUserRound size={14} />
                    GrowthQuest · Every mission matters.
                </footer>

            </div>
        </main>
    );
}
