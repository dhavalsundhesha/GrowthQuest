
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
    ArrowLeft,
    CalendarDays,
    Clock,
    Save,
    Loader2,
    CheckCircle2,
    Sparkles
} from "lucide-react";

const API_ROOT = (
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"
)
    .replace(/\/+$/, "")
    .replace(/\/api$/, "");

const API = `${API_ROOT}/api`;

const DAYS = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday"
];

export default function SettingsPage() {
    const router = useRouter();

    const [availableDays, setAvailableDays] = useState([
        "Saturday",
        "Sunday"
    ]);

    const [dailyStartTime, setDailyStartTime] = useState("14:30");
    const [dailyEndTime, setDailyEndTime] = useState("22:00");
    const [unavailableSlots, setUnavailableSlots] = useState([]);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const getHeaders = () => {
        const token = localStorage.getItem("gq_token");

        return {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token || ""}`
        };
    };

    useEffect(() => {
        const loadAvailability = async () => {
            try {
                const token = localStorage.getItem("gq_token");

                if (!token) {
                    router.push("/login");
                    return;
                }

                const response = await fetch(
                    `${API}/scheduler/availability`,
                    {
                        headers: getHeaders()
                    }
                );

                const data = await response.json();

                if (!response.ok || !data.success) {
                    throw new Error(
                        data.message || "Could not load availability."
                    );
                }

                const availability = data.availability;

                setAvailableDays(
                    availability.availableDays || ["Saturday", "Sunday"]
                );

                setDailyStartTime(
                    availability.dailyStartTime || "14:30"
                );

                setDailyEndTime(
                    availability.dailyEndTime || "22:00"
                );

                setUnavailableSlots(
                    availability.unavailableSlots || []
                );

            } catch (err) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        };

        loadAvailability();
    }, [router]);

    const toggleDay = (day) => {
        setAvailableDays((previous) => {
            if (previous.includes(day)) {
                return previous.filter((item) => item !== day);
            }

            return [...previous, day];
        });

        setSuccess("");
        setError("");
    };

    const saveAvailability = async () => {
        try {
            setSaving(true);
            setError("");
            setSuccess("");

            if (availableDays.length === 0) {
                throw new Error("Please select at least one free day.");
            }

            if (dailyStartTime >= dailyEndTime) {
                throw new Error("End time must be after start time.");
            }

            const response = await fetch(
                `${API}/scheduler/availability`,
                {
                    method: "POST",
                    headers: getHeaders(),
                    body: JSON.stringify({
                        dailyStartTime,
                        dailyEndTime,
                        unavailableSlots,
                        availableDays
                    })
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message || "Could not save availability."
                );
            }

            setSuccess("Your availability has been saved successfully!");

        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <main className="min-h-screen bg-[#09090f] flex items-center justify-center text-white">
                <Loader2 className="animate-spin text-violet-400" size={35} />
            </main>
        );
    }

    return (
        <main className="min-h-screen bg-[#09090f] px-5 py-8 text-white md:px-10">
            <div className="mx-auto max-w-4xl">

                <header className="mb-8 flex items-center gap-4">
                    <button
                        onClick={() => router.push("/")}
                        className="rounded-xl border border-white/10 p-3 hover:bg-white/5"
                    >
                        <ArrowLeft size={20} />
                    </button>

                    <div>
                        <p className="text-xs text-zinc-500">
                            GrowthQuest / Settings
                        </p>
                        <h1 className="text-2xl font-bold md:text-3xl">
                            Availability Settings
                        </h1>
                    </div>
                </header>

                <section className="mb-6 rounded-3xl border border-violet-400/20 bg-gradient-to-br from-[#241747] via-[#17142d] to-[#101827] p-6">
                    <div className="flex items-center gap-3 text-violet-300">
                        <Sparkles size={22} />
                        <span className="font-semibold">
                            SMART SCHEDULER
                        </span>
                    </div>

                    <h2 className="mt-4 text-2xl font-bold">
                        Set Your Weekly Routine
                    </h2>

                    <p className="mt-2 text-sm leading-6 text-zinc-400">
                        Select the days when you are free.
                        GrowthQuest will use your availability
                        to plan your pending tasks.
                    </p>
                </section>

                <section className="mb-6 rounded-2xl border border-white/10 bg-[#15141f] p-6">

                    <div className="mb-5 flex items-center gap-3">
                        <CalendarDays className="text-violet-300" size={23} />
                        <div>
                            <h2 className="text-xl font-bold">
                                Weekly Availability
                            </h2>
                            <p className="text-xs text-zinc-500">
                                Select your free days
                            </p>
                        </div>
                    </div>

                    <div className="space-y-3">
                        {DAYS.map((day) => {
                            const isFree = availableDays.includes(day);

                            return (
                                <button
                                    key={day}
                                    type="button"
                                    onClick={() => toggleDay(day)}
                                    className={`flex w-full items-center justify-between rounded-xl border p-4 transition ${isFree
                                        ? "border-violet-500/50 bg-violet-500/10"
                                        : "border-white/10 bg-white/[0.02] hover:bg-white/5"
                                        }`}
                                >
                                    <span className="font-medium">
                                        {day}
                                    </span>

                                    <span
                                        className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold ${isFree
                                            ? "bg-emerald-500/10 text-emerald-300"
                                            : "bg-red-500/10 text-red-300"
                                            }`}
                                    >
                                        {isFree ? (
                                            <>
                                                <CheckCircle2 size={16} />
                                                Free
                                            </>
                                        ) : (
                                            "Busy"
                                        )}
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    <p className="mt-4 text-xs text-zinc-500">
                        Free = Scheduler can plan tasks on this day.
                        Busy = Scheduler will skip this day.
                    </p>

                </section>

                <section className="mb-6 rounded-2xl border border-white/10 bg-[#15141f] p-6">

                    <div className="mb-5 flex items-center gap-3">
                        <Clock className="text-violet-300" size={23} />
                        <div>
                            <h2 className="text-xl font-bold">
                                Daily Available Time
                            </h2>
                            <p className="text-xs text-zinc-500">
                                Set your daily study hours
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">

                        <div>
                            <label className="mb-2 block text-sm text-zinc-400">
                                Start Time
                            </label>
                            <input
                                type="time"
                                value={dailyStartTime}
                                onChange={(e) =>
                                    setDailyStartTime(e.target.value)
                                }
                                className="w-full rounded-xl border border-white/10 bg-[#09090f] p-4 text-white outline-none focus:border-violet-500"
                            />
                        </div>

                        <div>
                            <label className="mb-2 block text-sm text-zinc-400">
                                End Time
                            </label>
                            <input
                                type="time"
                                value={dailyEndTime}
                                onChange={(e) =>
                                    setDailyEndTime(e.target.value)
                                }
                                className="w-full rounded-xl border border-white/10 bg-[#09090f] p-4 text-white outline-none focus:border-violet-500"
                            />
                        </div>

                    </div>
                </section>

                {error && (
                    <div className="mb-5 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
                        {error}
                    </div>
                )}

                {success && (
                    <div className="mb-5 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300">
                        <CheckCircle2 size={18} />
                        {success}
                    </div>
                )}

                <button
                    onClick={saveAvailability}
                    disabled={saving}
                    className="flex w-full items-center justify-center gap-3 rounded-xl bg-violet-600 px-6 py-4 font-semibold text-white transition hover:bg-violet-500 disabled:opacity-50"
                >
                    {saving ? (
                        <Loader2 className="animate-spin" size={20} />
                    ) : (
                        <Save size={20} />
                    )}

                    {saving ? "Saving..." : "Save Availability"}
                </button>

            </div>
        </main>
    );
}
