
"use client";

import { useEffect, useState } from "react";

const API_ROOT = (
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"
)
    .replace(/\/+$/, "")
    .replace(/\/api$/, "");

const API = `${API_ROOT}/api`;

const LEVELS = [
    {
        level: 1,
        name: "The Beginning",
        description: "Start your personal growth journey.",
        icon: "🌱",
        xp: 0,
        reward: "First Step Badge",
    },
    {
        level: 2,
        name: "Consistency",
        description: "Build habits and stay consistent.",
        icon: "🔥",
        xp: 100,
        reward: "Consistency Badge",
    },
    {
        level: 3,
        name: "Skill Builder",
        description: "Develop valuable skills and improve yourself.",
        icon: "⚡",
        xp: 200,
        reward: "Skill Builder Badge",
    },
    {
        level: 4,
        name: "The Creator",
        description: "Turn your skills into something meaningful.",
        icon: "🎨",
        xp: 300,
        reward: "Creator Badge",
    },
    {
        level: 5,
        name: "Mastermind",
        description: "Master your goals and become unstoppable.",
        icon: "👑",
        xp: 400,
        reward: "Mastermind Badge",
    },
];

// Find a JWT in browser storage without displaying it.
function getStoredToken() {
    const stores = [localStorage, sessionStorage];

    for (const store of stores) {
        const preferredKeys = [
            "gq_token",
            "token",
            "authToken",
            "accessToken",
        ];

        for (const key of preferredKeys) {
            const value = store.getItem(key);

            if (value && value.split(".").length === 3) {
                return value;
            }
        }

        // Also check common stored user/auth objects.
        for (let i = 0; i < store.length; i++) {
            const value = store.getItem(store.key(i));

            if (!value) continue;

            if (value.split(".").length === 3) {
                return value;
            }

            try {
                const parsed = JSON.parse(value);
                const possibleTokens = [
                    parsed?.token,
                    parsed?.accessToken,
                    parsed?.user?.token,
                    parsed?.data?.token,
                ];

                const token = possibleTokens.find(
                    item =>
                        typeof item === "string" &&
                        item.split(".").length === 3
                );

                if (token) return token;
            } catch {
                // Ignore values that are not JSON.
            }
        }
    }

    return null;
}

export default function RoadmapPage() {
    const [user, setUser] = useState({
        name: "",
        currentLevel: 1,
        totalXP: 0,
    });

    const [roadmap, setRoadmap] = useState([]);
    const [statistics, setStatistics] = useState({
        totalGoals: 0,
        totalTasks: 0,
        completedTasks: 0,
        pendingTasks: 0,
    });

    const [selectedLevel, setSelectedLevel] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        async function loadProgress() {
            try {
                const token = getStoredToken();

                if (!token) {
                    throw new Error(
                        "Login token nahi mila. Please logout karke dobara login karein."
                    );
                }

                const response = await fetch(
                    `${API}/roadmap/progress`,
                    {
                        method: "GET",
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                        cache: "no-store",
                    }
                );

                const data = await response.json();

                if (!response.ok || !data.success) {
                    throw new Error(
                        data.message || "Could not load roadmap progress."
                    );
                }

                setUser({
                    name: data.user?.name || "",
                    currentLevel: Number(data.user?.currentLevel) || 1,
                    totalXP: Number(data.user?.totalXP) || 0,
                });

                setRoadmap(data.roadmap || []);

                setStatistics(
                    data.statistics || {
                        totalGoals: 0,
                        totalTasks: 0,
                        completedTasks: 0,
                        pendingTasks: 0,
                    }
                );
            } catch (err) {
                setError(err.message || "Something went wrong.");
            } finally {
                setLoading(false);
            }
        }

        loadProgress();
    }, []);

    const currentLevel = Math.max(
        1,
        Math.min(5, user.currentLevel)
    );

    const currentLevelData = LEVELS[currentLevel - 1];

    const nextLevelXP =
        currentLevel < 5
            ? LEVELS[currentLevel].xp
            : currentLevelData.xp + 100;

    const xpProgress =
        currentLevel === 5
            ? 100
            : Math.min(
                100,
                Math.max(
                    0,
                    ((user.totalXP - currentLevelData.xp) /
                        (nextLevelXP - currentLevelData.xp)) * 100
                )
            );

    function getStatus(level) {
        const backendLevel = roadmap.find(
            item => item.level === level
        );

        if (backendLevel?.status) {
            return backendLevel.status;
        }

        if (level < currentLevel) return "completed";
        if (level === currentLevel) return "current";
        return "locked";
    }

    return (
        <main className="min-h-screen bg-[#09090f] text-white p-5 md:p-10">
            <div className="max-w-5xl mx-auto">

                {/* Header */}
                <div className="mb-10">
                    <p className="text-purple-400 font-semibold text-sm tracking-widest mb-2">
                        GROWTHQUEST JOURNEY
                    </p>

                    <h1 className="text-3xl md:text-4xl font-bold">
                        Level Roadmap 🗺️
                    </h1>

                    <p className="text-gray-400 mt-2">
                        Every step takes you closer to your best self.
                    </p>

                    {user.name && (
                        <p className="text-purple-300 text-sm mt-2">
                            Welcome, {user.name}!
                        </p>
                    )}
                </div>

                {/* Loading */}
                {loading && (
                    <div className="text-center py-16 text-gray-400">
                        Loading your roadmap...
                    </div>
                )}

                {/* Error */}
                {!loading && error && (
                    <div className="p-5 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-300">
                        {error}
                    </div>
                )}

                {/* Roadmap Content */}
                {!loading && !error && (
                    <>
                        {/* Progress Card */}
                        <section className="rounded-3xl border border-purple-500/30 bg-gradient-to-br from-purple-900/50 to-[#171326] p-6 mb-10">
                            <div className="flex flex-wrap justify-between gap-4 mb-5">
                                <div>
                                    <p className="text-gray-400 text-sm">
                                        YOUR CURRENT LEVEL
                                    </p>

                                    <h2 className="text-2xl font-bold mt-1">
                                        Level {currentLevel}: {currentLevelData.name}
                                    </h2>
                                </div>

                                <div className="text-right">
                                    <p className="text-gray-400 text-sm">
                                        TOTAL XP
                                    </p>

                                    <p className="text-3xl font-bold text-purple-300">
                                        {user.totalXP} XP
                                    </p>
                                </div>
                            </div>

                            <div className="flex justify-between text-sm mb-2">
                                <span className="text-gray-300">
                                    Next Level Progress
                                </span>

                                <span className="text-purple-300 font-bold">
                                    {Math.round(xpProgress)}%
                                </span>
                            </div>

                            <div className="h-3 rounded-full bg-black/50 overflow-hidden">
                                <div
                                    className="h-full bg-gradient-to-r from-purple-500 to-pink-400 rounded-full transition-all"
                                    style={{ width: `${xpProgress}%` }}
                                />
                            </div>

                            <p className="text-gray-400 text-xs mt-3">
                                {currentLevel === 5
                                    ? "You have reached the highest roadmap level!"
                                    : `${Math.max(0, nextLevelXP - user.totalXP)} XP remaining for the next level.`}
                            </p>
                        </section>

                        {/* Statistics */}
                        <section className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-10">
                            {[
                                {
                                    label: "Total Goals",
                                    value: statistics.totalGoals,
                                },
                                {
                                    label: "Total Tasks",
                                    value: statistics.totalTasks,
                                },
                                {
                                    label: "Completed",
                                    value: statistics.completedTasks,
                                },
                                {
                                    label: "Pending",
                                    value: statistics.pendingTasks,
                                },
                            ].map((item) => (
                                <div
                                    key={item.label}
                                    className="rounded-2xl border border-white/10 bg-[#15151f] p-4"
                                >
                                    <p className="text-gray-400 text-xs">
                                        {item.label}
                                    </p>
                                    <p className="text-2xl font-bold text-purple-300 mt-2">
                                        {item.value}
                                    </p>
                                </div>
                            ))}
                        </section>

                        {/* Roadmap */}
                        <section>
                            <div className="mb-8">
                                <h2 className="text-2xl font-bold">
                                    Your Level Journey
                                </h2>

                                <p className="text-gray-400 text-sm mt-1">
                                    Complete each level to unlock your next adventure.
                                </p>
                            </div>

                            <div className="relative max-w-2xl mx-auto py-5">
                                <div className="absolute left-1/2 -translate-x-1/2 top-10 bottom-10 w-1 bg-purple-900/70 rounded-full" />

                                <div className="relative space-y-8">
                                    {LEVELS.map((level, index) => {
                                        const status = getStatus(level.level);

                                        return (
                                            <div
                                                key={level.level}
                                                className={`relative flex items-center ${index % 2 === 0
                                                    ? "justify-start"
                                                    : "justify-end"
                                                    }`}
                                            >
                                                <button
                                                    onClick={() =>
                                                        setSelectedLevel(
                                                            selectedLevel === level.level
                                                                ? null
                                                                : level.level
                                                        )
                                                    }
                                                    className={`relative z-10 w-[46%] min-h-36 p-4 md:p-5 rounded-2xl border text-left transition-all hover:scale-[1.03] ${status === "completed"
                                                        ? "bg-green-500/10 border-green-500/40"
                                                        : status === "current"
                                                            ? "bg-purple-600/20 border-purple-400 shadow-lg shadow-purple-900/30"
                                                            : "bg-[#15151f] border-white/10 opacity-60"
                                                        }`}
                                                >
                                                    <div className="flex items-center justify-between gap-2">
                                                        <span className="text-3xl">
                                                            {level.icon}
                                                        </span>

                                                        <span className="text-xs font-semibold">
                                                            {status === "completed"
                                                                ? "✓ COMPLETED"
                                                                : status === "current"
                                                                    ? "★ CURRENT"
                                                                    : "🔒 LOCKED"}
                                                        </span>
                                                    </div>

                                                    <p className="text-xs text-gray-400 mt-3">
                                                        LEVEL {level.level}
                                                    </p>

                                                    <h3 className="font-bold text-base md:text-lg mt-1">
                                                        {level.name}
                                                    </h3>

                                                    <p className="text-xs text-purple-300 mt-2">
                                                        {level.xp} XP required
                                                    </p>
                                                </button>

                                                <div
                                                    className={`absolute left-1/2 -translate-x-1/2 z-20 w-12 h-12 rounded-full border-4 border-[#09090f] flex items-center justify-center text-lg ${status === "completed"
                                                        ? "bg-green-500"
                                                        : status === "current"
                                                            ? "bg-purple-500 shadow-lg shadow-purple-500/50"
                                                            : "bg-gray-700"
                                                        }`}
                                                >
                                                    {status === "completed"
                                                        ? "✓"
                                                        : status === "current"
                                                            ? "★"
                                                            : "🔒"}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </section>

                        {/* Selected Level Details */}
                        {selectedLevel && (
                            <section className="mt-10 p-6 rounded-2xl bg-[#171326] border border-purple-500/30">
                                {(() => {
                                    const level = LEVELS.find(
                                        item => item.level === selectedLevel
                                    );

                                    const status = getStatus(level.level);

                                    const backendLevel = roadmap.find(
                                        item => item.level === level.level
                                    );

                                    return (
                                        <>
                                            <div className="flex justify-between items-start gap-3">
                                                <div>
                                                    <p className="text-purple-400 text-sm">
                                                        LEVEL {level.level}
                                                    </p>

                                                    <h2 className="text-2xl font-bold mt-1">
                                                        {level.icon} {level.name}
                                                    </h2>
                                                </div>

                                                <button
                                                    onClick={() => setSelectedLevel(null)}
                                                    className="text-gray-400 hover:text-white"
                                                >
                                                    ✕
                                                </button>
                                            </div>

                                            <p className="text-gray-300 mt-4">
                                                {level.description}
                                            </p>

                                            <div className="mt-5 grid grid-cols-2 gap-4">
                                                <div className="bg-black/20 p-4 rounded-xl">
                                                    <p className="text-gray-400 text-xs">
                                                        REQUIRED XP
                                                    </p>
                                                    <p className="font-bold mt-1">
                                                        {level.xp} XP
                                                    </p>
                                                </div>

                                                <div className="bg-black/20 p-4 rounded-xl">
                                                    <p className="text-gray-400 text-xs">
                                                        REWARD
                                                    </p>
                                                    <p className="font-bold mt-1">
                                                        🏆 {level.reward}
                                                    </p>
                                                </div>
                                            </div>

                                            {backendLevel && (
                                                <div className="mt-4 text-sm text-gray-300">
                                                    Mission progress:{" "}
                                                    {backendLevel.completedTasks || 0}/10 tasks
                                                    <div className="h-2 bg-black/40 rounded-full mt-2 overflow-hidden">
                                                        <div
                                                            className="h-full bg-purple-500 rounded-full"
                                                            style={{
                                                                width: `${backendLevel.progress || 0}%`,
                                                            }}
                                                        />
                                                    </div>
                                                </div>
                                            )}

                                            <p className="text-sm mt-5 text-purple-300">
                                                {status === "completed"
                                                    ? "You have completed this level!"
                                                    : status === "current"
                                                        ? "This is your active level. Keep growing!"
                                                        : "Complete your current level to unlock this level."}
                                            </p>
                                        </>
                                    );
                                })()}
                            </section>
                        )}
                    </>
                )}

                <div className="text-center mt-12 text-gray-500 text-sm">
                    Keep learning. Keep growing. Keep leveling up. 🚀
                </div>
            </div>
        </main>
    );
}
