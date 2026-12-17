
"use client";

import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";

import { useEffect, useRef, useState } from "react";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

const sections = [
    { title: "Dashboard", type: "Section", href: "/" },
    { title: "My Goals", type: "Section", href: "/goals" },
    { title: "Roadmap", type: "Section", href: "/roadmap" },
    { title: "Daily Missions", type: "Section", href: "/missions" },
    { title: "AI Mentor", type: "Section", href: "/ai-mentor" },
    { title: "Learning Library", type: "Section", href: "/library" },
    { title: "Achievements", type: "Section", href: "/achievements" },
    { title: "Community", type: "Section", href: "/community" },
    { title: "Settings", type: "Section", href: "/settings" }
];

function extractArray(payload, keys) {
    if (Array.isArray(payload)) return payload;

    for (const key of keys) {
        if (Array.isArray(payload?.[key])) return payload[key];
        if (Array.isArray(payload?.data?.[key])) return payload.data[key];
    }

    if (Array.isArray(payload?.data)) return payload.data;

    return [];
}

export default function GlobalSearch() {
    const router = useRouter();

    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    const [goals, setGoals] = useState([]);
    const [missions, setMissions] = useState([]);
    const [loading, setLoading] = useState(false);


    const searchRef = useRef(null);

    // Close search when clicking outside
    useEffect(() => {
        function handleOutsideClick(event) {
            if (
                searchRef.current &&
                !searchRef.current.contains(event.target)
            ) {
                setOpen(false);
            }
        }

        // Close search when pressing Escape
        function handleEscape(event) {
            if (event.key === "Escape") {
                setOpen(false);
            }
        }

        document.addEventListener("mousedown", handleOutsideClick);
        document.addEventListener("keydown", handleEscape);

        return () => {
            document.removeEventListener("mousedown", handleOutsideClick);
            document.removeEventListener("keydown", handleEscape);
        };
    }, []);

    useEffect(() => {
        if (!open) return;

        let cancelled = false;

        async function loadSearchData() {
            setLoading(true);

            try {
                const token = localStorage.getItem("gq_token");

                const headers = token
                    ? { Authorization: `Bearer ${token}` }
                    : {};

                const [goalsResponse, missionsResponse] = await Promise.all([
                    fetch(`${API}/api/goals/all`, { headers }),
                    fetch(`${API}/api/scheduler/today`, { headers })
                ]);

                const goalsData = goalsResponse.ok
                    ? await goalsResponse.json()
                    : [];

                const missionsData = missionsResponse.ok
                    ? await missionsResponse.json()
                    : [];

                if (!cancelled) {
                    setGoals(
                        extractArray(goalsData, ["goals", "data"])
                    );

                    setMissions(
                        extractArray(missionsData, [
                            "missions",
                            "tasks",
                            "schedule",
                            "data"
                        ])
                    );
                }
            } catch (error) {
                console.error("Global search error:", error);
            } finally {
                if (!cancelled) setLoading(false);
            }
        }

        loadSearchData();

        return () => {
            cancelled = true;
        };
    }, [open]);

    const searchTerm = query.trim().toLowerCase();

    const goalResults = goals
        .filter((goal) =>
            `${goal.title || ""} ${goal.description || ""}`
                .toLowerCase()
                .includes(searchTerm)
        )
        .map((goal) => ({
            type: "Goal",
            title: goal.title || "Untitled Goal",
            detail: goal.description || "Your learning goal",
            href: "/goals"
        }));

    const missionResults = missions
        .filter((mission) => {
            const title =
                mission.taskTitle ||
                mission.title ||
                mission.task?.title ||
                mission.name ||
                "";

            const detail =
                mission.goalTitle ||
                mission.topic ||
                mission.description ||
                "";

            return `${title} ${detail}`
                .toLowerCase()
                .includes(searchTerm);
        })
        .map((mission) => ({
            type: "Mission",
            title:
                mission.taskTitle ||
                mission.title ||
                mission.task?.title ||
                mission.name ||
                "Daily Mission",
            detail:
                mission.goalTitle ||
                mission.topic ||
                mission.description ||
                "Your daily mission",
            href: "/missions"
        }));

    const sectionResults = sections.filter((section) =>
        section.title.toLowerCase().includes(searchTerm)
    );

    const results = searchTerm
        ? [...sectionResults, ...goalResults, ...missionResults]
        : [];

    function openResult(result) {
        setOpen(false);
        setQuery("");
        router.push(result.href);
    }

    return (
        <div ref={searchRef} className="relative shrink-0 z-[60]">
            <button
                onClick={() => {
                    setOpen((previous) => !previous);
                    setQuery("");
                }}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-[#15141f] text-zinc-300 shadow-lg transition hover:border-violet-500/40 hover:bg-violet-600/15 hover:text-white"
                title="Search GrowthQuest"
                aria-label="Search GrowthQuest"
            >
                {open ? <X size={19} /> : <Search size={19} />}
            </button>

            {open && (
                <div className="absolute right-0 top-14 w-[350px] max-w-[90vw] rounded-2xl border border-violet-500/20 bg-[#171622] p-4 shadow-2xl">
                    {/* Search dropdown content */}
                </div>
            )}

            {open && (
                <div className="absolute right-0 top-14 w-[350px] max-w-[90vw] rounded-2xl border border-violet-500/20 bg-[#171622] p-4 shadow-2xl">
                    <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3">
                        <Search size={17} className="text-violet-300" />

                        <input
                            autoFocus
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                            placeholder="Search goals, missions, pages..."
                            className="w-full bg-transparent py-3 text-sm text-white outline-none placeholder:text-zinc-500"
                        />

                        {query && (
                            <button
                                onClick={() => setQuery("")}
                                className="text-zinc-400 hover:text-white"
                                aria-label="Clear search"
                            >
                                <X size={16} />
                            </button>
                        )}
                    </div>

                    <div className="mt-4 max-h-80 space-y-1 overflow-y-auto">
                        {!searchTerm ? (
                            <p className="py-5 text-center text-sm text-zinc-500">
                                Search your goals, missions and pages.
                            </p>
                        ) : (
                            <>
                                {loading && (
                                    <p className="py-3 text-center text-xs text-violet-300">
                                        Loading your data...
                                    </p>
                                )}

                                {results.length === 0 && !loading && (
                                    <p className="py-5 text-center text-sm text-zinc-500">
                                        No results found.
                                    </p>
                                )}

                                {results.map((result, index) => (
                                    <button
                                        key={`${result.type}-${index}`}
                                        onClick={() => openResult(result)}
                                        className="w-full rounded-xl p-3 text-left transition hover:bg-violet-500/10"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-sm font-semibold text-white">
                                                {result.title}
                                            </span>

                                            <span className="shrink-0 text-[10px] text-violet-300">
                                                {result.type}
                                            </span>
                                        </div>

                                        <p className="mt-1 truncate text-xs text-zinc-500">
                                            {result.detail}
                                        </p>
                                    </button>
                                ))}
                            </>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
