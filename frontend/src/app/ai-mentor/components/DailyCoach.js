
"use client";

import { useState } from "react";
import {
    Sparkles,
    CalendarCheck,
    Target,
    Zap,
    Loader2,
    RefreshCw,
} from "lucide-react";

const API =
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

export default function DailyCoach() {
    const [plan, setPlan] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const generatePlan = async () => {
        try {
            setLoading(true);
            setError("");
            setPlan("");

            const token = localStorage.getItem("gq_token");

            if (!token) {
                throw new Error("Please login again.");
            }

            const response = await fetch(`${API}/ai/daily-coach`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Unable to generate plan.");
            }

            setPlan(data.plan);
        } catch (err) {
            setError(err.message || "Daily Coach is unavailable.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <section className="bg-[#15151f] border border-purple-500/20 rounded-2xl p-5 md:p-6">

            <div className="flex items-center gap-3 mb-5">
                <div className="bg-purple-600/20 p-3 rounded-xl">
                    <Sparkles className="text-purple-400" size={25} />
                </div>

                <div className="flex-1">
                    <h2 className="text-xl font-bold text-white">
                        AI Smart Daily Coach
                    </h2>
                    <p className="text-gray-400 text-sm">
                        Your personalized daily growth plan
                    </p>
                </div>

                <Zap className="text-yellow-400" size={23} />
            </div>

            <div className="bg-[#222230] rounded-xl p-4 mb-5">
                <div className="flex items-center gap-2 mb-2">
                    <Target className="text-purple-400" size={19} />
                    <h3 className="font-semibold text-white">
                        Your Daily Mission
                    </h3>
                </div>

                <p className="text-gray-400 text-sm leading-6">
                    Let AI analyze your GrowthQuest goals, tasks,
                    deadlines and XP progress to suggest what you
                    should focus on today.
                </p>
            </div>

            <button
                onClick={generatePlan}
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white font-semibold rounded-xl py-3 transition"
            >
                {loading ? (
                    <>
                        <Loader2 className="animate-spin" size={19} />
                        Creating your daily plan...
                    </>
                ) : (
                    <>
                        <CalendarCheck size={19} />
                        Generate My Daily Plan
                    </>
                )}
            </button>

            {error && (
                <p className="text-red-400 text-sm mt-4">
                    {error}
                </p>
            )}

            {plan && (
                <div className="mt-5 bg-[#222230] border border-purple-500/20 rounded-xl p-5">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-white font-semibold">
                            Your AI Daily Plan
                        </h3>

                        <button
                            onClick={generatePlan}
                            disabled={loading}
                            className="text-purple-400 hover:text-purple-300"
                            title="Regenerate plan"
                        >
                            <RefreshCw size={18} />
                        </button>
                    </div>

                    <div className="text-gray-200 text-sm leading-7 whitespace-pre-wrap">
                        {plan}
                    </div>
                </div>
            )}
        </section>
    );
}
