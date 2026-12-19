
"use client";

import { useEffect, useState } from "react";
import {
    Trophy,
    Lock,
    Sparkles,
    RefreshCw,
    ArrowLeft,
    Award
} from "lucide-react";
import Link from "next/link";

const API =
    `${process.env.NEXT_PUBLIC_API_URL || "https://growthquest-backend.onrender.com"}/api`;

export default function AchievementsPage() {
    const [achievements, setAchievements] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const loadAchievements = async () => {
        try {
            setLoading(true);
            setError("");

            const token = localStorage.getItem("gq_token");

            const response = await fetch(`${API}/achievements`, {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            const text = await response.text();

            let data;

            try {
                data = JSON.parse(text);
            } catch {
                throw new Error(
                    `Backend returned invalid response (${response.status}). Check API URL and backend route.`
                );
            }

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Unable to load achievements");
            }

            setAchievements(data.achievements || []);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadAchievements();
    }, []);

    const totalXP = achievements.reduce(
        (total, item) => total + (item.xpReward || 0),
        0
    );

    return (
        <main className="min-h-screen bg-[#0b0912] p-5 text-white md:p-8">
            <div className="mx-auto max-w-6xl">

                <Link
                    href="/"
                    className="mb-6 inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-white"
                >
                    <ArrowLeft size={17} />
                    Back to Dashboard
                </Link>

                <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <p className="mb-2 text-sm font-semibold text-purple-400">
                            GROWTHQUEST / REWARDS
                        </p>

                        <h1 className="text-3xl font-bold md:text-4xl">
                            My Achievements
                        </h1>

                        <p className="mt-2 text-zinc-400">
                            Celebrate every milestone in your learning journey.
                        </p>
                    </div>

                    <button
                        onClick={loadAchievements}
                        disabled={loading}
                        className="flex items-center gap-2 rounded-xl bg-purple-600 px-5 py-3 font-semibold hover:bg-purple-500 disabled:opacity-50"
                    >
                        <RefreshCw size={17} />
                        Refresh
                    </button>
                </div>

                <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">

                    <div className="rounded-2xl border border-white/10 bg-[#171422] p-5">
                        <Trophy className="mb-3 text-yellow-400" size={25} />
                        <p className="text-3xl font-bold">
                            {achievements.length}
                        </p>
                        <p className="text-sm text-zinc-400">
                            Unlocked Achievements
                        </p>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-[#171422] p-5">
                        <Sparkles className="mb-3 text-purple-400" size={25} />
                        <p className="text-3xl font-bold">{totalXP}</p>
                        <p className="text-sm text-zinc-400">
                            Achievement Reward XP
                        </p>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-[#171422] p-5">
                        <Award className="mb-3 text-cyan-400" size={25} />
                        <p className="text-3xl font-bold">
                            {new Set(achievements.map(a => a.category)).size}
                        </p>
                        <p className="text-sm text-zinc-400">
                            Categories Unlocked
                        </p>
                    </div>
                </div>

                {loading ? (
                    <div className="py-20 text-center text-zinc-400">
                        Loading achievements...
                    </div>
                ) : error ? (
                    <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-5 text-center text-red-300">
                        {error}
                    </div>
                ) : achievements.length === 0 ? (
                    <div className="rounded-2xl border border-white/10 bg-[#171422] p-12 text-center">
                        <Lock className="mx-auto mb-4 text-zinc-500" size={45} />
                        <h2 className="text-xl font-bold">
                            No Achievements Yet
                        </h2>
                        <p className="mt-2 text-sm text-zinc-400">
                            Complete learning missions to unlock your first badge!
                        </p>
                    </div>
                ) : (
                    <section>
                        <h2 className="mb-5 text-xl font-bold">
                            Your Unlocked Badges
                        </h2>

                        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                            {achievements.map((item) => (
                                <div
                                    key={item.achievementId}
                                    className="rounded-2xl border border-purple-500/20 bg-[#171422] p-6 transition hover:border-purple-400/50"
                                >
                                    <div className="mb-5 flex items-center justify-between">
                                        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-purple-500/15 text-4xl">
                                            {item.icon || "🏆"}
                                        </div>

                                        <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-400">
                                            UNLOCKED
                                        </span>
                                    </div>

                                    <h3 className="text-lg font-bold">
                                        {item.title}
                                    </h3>

                                    <p className="mt-2 min-h-10 text-sm text-zinc-400">
                                        {item.description}
                                    </p>

                                    <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4">
                                        <span className="text-xs text-zinc-500">
                                            {item.category}
                                        </span>

                                        <span className="font-bold text-purple-300">
                                            +{item.xpReward} XP
                                        </span>
                                    </div>

                                    <p className="mt-3 text-xs text-zinc-500">
                                        Unlocked:{" "}
                                        {new Date(item.unlockedAt).toLocaleDateString()}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </section>
                )}

            </div>
        </main>
    );
}
