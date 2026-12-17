
"use client";

import { useState, useEffect, useRef } from "react";

import {
    Sparkles,
    Send,
    Bot,
    User,
    Lightbulb,
    Target,
    Loader2,
    RefreshCw,
    Clock,
    BookOpen,
    AlertCircle,
    CheckCircle2,
    Trophy,
    ChevronDown,
    ChevronUp
} from "lucide-react";

import DailyCoach from "./components/DailyCoach";

const API_ROOT = (
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"
)
    .replace(/\/+$/, "")
    .replace(/\/api$/, "");

const API = `${API_ROOT}/api`;

export default function AIMentorPage() {
    const [message, setMessage] = useState("");


    const [messages, setMessages] = useState([
        {
            role: "assistant",
            content:
                "Hello! 👋 I am your GrowthQuest AI Mentor. Tell me about your goals, learning challenges, or progress. I am here to guide you!"
        }
    ]);

    const [loading, setLoading] = useState(false);
    const [historyLoading, setHistoryLoading] = useState(true);


    // STUDY RECOMMENDATIONS
    const [recommendations, setRecommendations] = useState([]);
    const [recommendationSummary, setRecommendationSummary] = useState("");
    const [recommendationLoading, setRecommendationLoading] = useState(true);
    const [recommendationError, setRecommendationError] = useState("");
    const [recommendationMessage, setRecommendationMessage] = useState("");

    const [showRecommendations, setShowRecommendations] = useState(false);

    // ADD AI MISSION TO MY GOALS
    const [myGoals, setMyGoals] = useState([]);
    const [selectedGoals, setSelectedGoals] = useState({});
    const [addingMission, setAddingMission] = useState({});
    const [addedMissions, setAddedMissions] = useState({});
    const [goalLoadError, setGoalLoadError] = useState("");

    const messagesEndRef = useRef(null);

    // LOAD CHAT HISTORY
    useEffect(() => {
        const loadChatHistory = async () => {
            try {
                const token = localStorage.getItem("gq_token");

                if (!token) {
                    setHistoryLoading(false);
                    return;
                }

                const response = await fetch(`${API}/ai/history`, {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                });

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(
                        data.message || "Unable to load chat history"
                    );
                }

                if (data.success && data.messages?.length > 0) {
                    setMessages(
                        data.messages.map((item) => ({
                            role:
                                item.role === "user"
                                    ? "user"
                                    : "assistant",
                            content: item.message
                        }))
                    );
                }
            } catch (error) {
                console.error("Chat History Error:", error);
            } finally {
                setHistoryLoading(false);
            }
        };

        loadChatHistory();
    }, []);

    // LOAD AI STUDY RECOMMENDATIONS
    const loadRecommendations = async () => {
        setRecommendationLoading(true);
        setRecommendationError("");
        setRecommendationMessage("");

        try {
            const token = localStorage.getItem("gq_token");

            if (!token) {
                throw new Error("Please login again.");
            }

            const response = await fetch(
                `${API}/ai/pdf/quiz/recommendations`,
                {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`
                    },
                    cache: "no-store"
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Unable to load recommendations."
                );
            }

            if (!data.success) {
                throw new Error(
                    data.message || "Recommendations unavailable."
                );
            }

            setRecommendations(
                Array.isArray(data.recommendations)
                    ? data.recommendations
                    : []
            );

            setRecommendationSummary(data.summary || "");
            setRecommendationMessage(data.message || "");

        } catch (error) {
            console.warn("Study Recommendations temporarily unavailable:", error.message);

            setRecommendations([]);
            setRecommendationSummary("");

            setRecommendationError(
                "AI recommendations are temporarily unavailable. Please try again."
            );
        } finally {
            setRecommendationLoading(false);
        }
    };

    useEffect(() => {
        loadRecommendations();
    }, []);

    // LOAD MY EXISTING GOALS
    const loadMyGoals = async () => {
        try {
            const token = localStorage.getItem("gq_token");

            if (!token) {
                throw new Error("Please login again.");
            }

            const response = await fetch(`${API}/goals/all`, {
                headers: {
                    Authorization: `Bearer ${token}`
                },
                cache: "no-store"
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Unable to load goals.");
            }

            const goals = Array.isArray(data.goals) ? data.goals : [];

            console.log("ALL GOALS FROM API:", data.goals);
            console.log(
                "GOAL STATUSES:",
                data.goals?.map((goal) => ({
                    title: goal.title,
                    status: goal.status
                }))
            );

            setMyGoals(goals);
        } catch (error) {
            console.error("Load Goals Error:", error);
            setGoalLoadError(error.message);
        }
    };

    useEffect(() => {
        loadMyGoals();
    }, []);


    // AUTO SCROLL
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({
            behavior: "smooth"
        });
    }, [messages, loading]);

    // SEND MESSAGE TO AI
    const sendMessage = async (text = message) => {
        const question = text.trim();

        if (!question || loading) return;

        const updatedMessages = [
            ...messages,
            {
                role: "user",
                content: question
            }
        ];

        setMessages(updatedMessages);
        setMessage("");
        setLoading(true);

        try {
            const token = localStorage.getItem("gq_token");

            if (!token) {
                throw new Error("Please login again.");
            }

            const response = await fetch(`${API}/ai/chat`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    message: question
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Unable to get AI response"
                );
            }

            setMessages((previous) => [
                ...previous,
                {
                    role: "assistant",
                    content:
                        data.reply ||
                        data.response ||
                        data.message ||
                        "No response received."
                }
            ]);
        } catch (error) {
            console.error("AI Mentor Error:", error);

            setMessages((previous) => [
                ...previous,
                {
                    role: "assistant",
                    content:
                        error.message ||
                        "AI Mentor is temporarily unavailable."
                }
            ]);
        } finally {
            setLoading(false);
        }
    };

    // ADD AI DAILY MISSION TO SELECTED GOAL
    const addMissionToGoal = async (item, index) => {
        const goalId = selectedGoals[index];

        if (!goalId) {
            alert("Please select a goal first.");
            return;
        }

        const selectedGoal = myGoals.find(
            (goal) => goal._id === goalId
        );

        if (!selectedGoal) {
            alert("Selected goal not found.");
            return;
        }

        const missionTitle = (item.dailyMission || "").trim();

        if (!missionTitle) {
            alert("AI daily mission is empty.");
            return;
        }

        // Prevent duplicate mission in the selected goal
        const alreadyExists = (selectedGoal.tasks || []).some(
            (task) =>
                task.title?.trim().toLowerCase() ===
                missionTitle.toLowerCase()
        );

        if (alreadyExists) {
            alert("This mission already exists in this goal.");
            return;
        }

        try {
            setAddingMission((prev) => ({
                ...prev,
                [index]: true
            }));

            const token = localStorage.getItem("gq_token");

            const response = await fetch(
                `${API}/goals/${goalId}/tasks`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },

                    body: JSON.stringify({
                        title: missionTitle,
                        topic: item.topic || "",
                        description: [
                            item.reason || "",
                            ...(Array.isArray(item.studyPlan)
                                ? item.studyPlan
                                : [])
                        ].filter(Boolean).join("\n"),
                        estimatedMinutes: Math.max(
                            1,
                            Number(item.estimatedMinutes) || 30
                        ),
                        priority: ["High", "Medium", "Low"].includes(item.priority)
                            ? item.priority
                            : "Medium",
                        source: "ai"
                    })

                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Unable to add mission.");
            }

            setAddedMissions((prev) => ({
                ...prev,
                [index]: true
            }));

            // Refresh goals so duplicate checking uses updated tasks
            await loadMyGoals();

            alert("Mission successfully added to your Goal! 🎉");

        } catch (error) {
            console.error("Add Mission Error:", error);
            alert(error.message || "Something went wrong.");
        } finally {
            setAddingMission((prev) => ({
                ...prev,
                [index]: false
            }));
        }
    };

    const suggestions = [
        "Help me plan my day",
        "How can I improve my consistency?",
        "Give me learning tips",
        "How can I achieve my goal faster?"
    ];

    const getPriorityStyle = (priority) => {
        switch (priority?.toLowerCase()) {
            case "high":
                return "bg-red-500/10 text-red-400 border-red-500/20";

            case "medium":
                return "bg-yellow-500/10 text-yellow-400 border-yellow-500/20";

            default:
                return "bg-green-500/10 text-green-400 border-green-500/20";
        }
    };

    const getAccuracyColor = (accuracy) => {
        if (accuracy < 60) return "text-red-400";
        if (accuracy < 80) return "text-yellow-400";
        return "text-green-400";
    };

    return (
        <main className="min-h-screen bg-[#09090f] text-white p-5 md:p-8">
            <div className="max-w-6xl mx-auto">

                {/* HEADER */}
                <div className="flex items-center gap-3 mb-6">
                    <div className="bg-purple-600 p-3 rounded-xl">
                        <Sparkles size={25} />
                    </div>

                    <div>
                        <p className="text-gray-500 text-sm">
                            GrowthQuest / Workspace
                        </p>

                        <h1 className="text-3xl font-bold">
                            AI Mentor
                        </h1>

                        <p className="text-gray-400 text-sm mt-1">
                            Your personal growth companion
                        </p>
                    </div>
                </div>

                {/* AI DAILY COACH */}
                <div className="mb-6">
                    <DailyCoach />
                </div>

                {/* AI PERSONALIZED STUDY RECOMMENDATIONS */}
                <section className="bg-[#15151f] border border-purple-500/20 rounded-2xl p-5 md:p-6 mb-6">

                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">

                        <div className="flex items-center gap-3">
                            <div className="bg-purple-600/20 p-3 rounded-xl">
                                <BookOpen
                                    className="text-purple-400"
                                    size={25}
                                />
                            </div>

                            <div>
                                <h2 className="text-xl font-bold">
                                    AI Study Recommendations
                                </h2>

                                <p className="text-gray-400 text-sm mt-1">
                                    Personalized learning plans based on your quiz performance
                                </p>
                            </div>
                        </div>

                        <button
                            onClick={loadRecommendations}
                            disabled={recommendationLoading}
                            className="flex items-center justify-center gap-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 px-4 py-2.5 rounded-xl text-sm font-medium transition"
                        >
                            <RefreshCw
                                size={17}
                                className={
                                    recommendationLoading
                                        ? "animate-spin"
                                        : ""
                                }
                            />

                            {recommendationLoading
                                ? "Generating..."
                                : "Refresh Recommendations"}
                        </button>

                        <button
                            onClick={() => setShowRecommendations((prev) => !prev)}
                            className="bg-purple-600/20 hover:bg-purple-600/30 p-3 rounded-xl transition"
                            aria-label="Toggle study recommendations"
                        >
                            {showRecommendations ? (
                                <ChevronUp size={20} className="text-purple-300" />
                            ) : (
                                <ChevronDown size={20} className="text-purple-300" />
                            )}
                        </button>
                    </div>

                    {showRecommendations && (
                        <>
                            {/* LOADING */}
                            {recommendationLoading && (
                                <div className="flex flex-col items-center justify-center py-12 text-purple-300">
                                    <Loader2
                                        size={35}
                                        className="animate-spin mb-3"
                                    />

                                    <p className="font-medium">
                                        AI is analyzing your learning performance...
                                    </p>

                                    <p className="text-gray-500 text-sm mt-2">
                                        Creating your personalized study plan
                                    </p>
                                </div>
                            )}

                            {/* ERROR */}
                            {!recommendationLoading && recommendationError && (
                                <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-5">
                                    <div className="flex items-center gap-2 text-red-400 mb-2">
                                        <AlertCircle size={20} />

                                        <h3 className="font-semibold">
                                            Unable to load recommendations
                                        </h3>
                                    </div>

                                    <p className="text-gray-300 text-sm mb-4">
                                        {recommendationError}
                                    </p>

                                    <button
                                        onClick={loadRecommendations}
                                        className="bg-red-500/20 hover:bg-red-500/30 px-4 py-2 rounded-lg text-sm"
                                    >
                                        Try Again
                                    </button>
                                </div>
                            )}

                            {/* NO QUIZ DATA */}
                            {!recommendationLoading &&
                                !recommendationError &&
                                recommendations.length === 0 && (

                                    <div className="bg-[#222230] border border-white/5 rounded-xl p-7 text-center">

                                        <div className="bg-purple-600/20 w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-4">
                                            <Target
                                                size={27}
                                                className="text-purple-400"
                                            />
                                        </div>

                                        <h3 className="font-semibold text-lg mb-2">
                                            Your Study Journey Starts Here!
                                        </h3>

                                        <p className="text-gray-400 text-sm max-w-md mx-auto">
                                            {recommendationMessage ||
                                                "Complete your first PDF quiz to unlock AI-powered personalized study recommendations."}
                                        </p>
                                    </div>
                                )}

                            {/* RECOMMENDATION RESULTS */}
                            {!recommendationLoading &&
                                !recommendationError &&
                                recommendations.length > 0 && (

                                    <div className="space-y-5">

                                        {/* AI SUMMARY */}
                                        {recommendationSummary && (
                                            <div className="bg-purple-600/10 border border-purple-500/20 rounded-xl p-4">
                                                <div className="flex items-center gap-2 text-purple-300 mb-2">
                                                    <Sparkles size={18} />

                                                    <h3 className="font-semibold">
                                                        Your AI Learning Summary
                                                    </h3>
                                                </div>

                                                <p className="text-gray-300 text-sm leading-6">
                                                    {recommendationSummary}
                                                </p>
                                            </div>
                                        )}

                                        {/* RECOMMENDATION COUNT */}
                                        <div className="flex items-center justify-between">
                                            <h3 className="font-semibold text-gray-200">
                                                Your Personalized Study Plans
                                            </h3>

                                            <span className="text-xs text-purple-300 bg-purple-500/10 px-3 py-1.5 rounded-full">
                                                {recommendations.length} Topics
                                            </span>
                                        </div>

                                        {/* TOPIC CARDS */}
                                        <div className="grid md:grid-cols-2 gap-4">

                                            {recommendations.map((item, index) => (

                                                <div
                                                    key={`${item.topic}-${index}`}
                                                    className="bg-[#222230] border border-white/10 rounded-xl p-5 hover:border-purple-500/40 transition"
                                                >

                                                    {/* CARD HEADER */}
                                                    <div className="flex items-start justify-between gap-3 mb-4">

                                                        <div className="flex items-start gap-3">
                                                            <div className="bg-purple-600/20 p-2.5 rounded-lg">
                                                                <BookOpen
                                                                    size={21}
                                                                    className="text-purple-400"
                                                                />
                                                            </div>

                                                            <div>
                                                                <h3 className="font-semibold text-white">
                                                                    {item.topic}
                                                                </h3>

                                                                <p className="text-xs text-gray-500 mt-1">
                                                                    Learning Recommendation
                                                                </p>
                                                            </div>
                                                        </div>

                                                        <span
                                                            className={`text-xs px-2.5 py-1 rounded-full border whitespace-nowrap ${getPriorityStyle(item.priority)}`}
                                                        >
                                                            {item.priority || "Normal"} Priority
                                                        </span>
                                                    </div>

                                                    {/* ACCURACY */}
                                                    <div className="bg-[#15151f] rounded-lg p-3 mb-4">

                                                        <div className="flex items-center justify-between mb-2">
                                                            <span className="text-xs text-gray-400">
                                                                Quiz Accuracy
                                                            </span>

                                                            <span
                                                                className={`font-bold text-lg ${getAccuracyColor(item.accuracy)}`}
                                                            >
                                                                {item.accuracy}%
                                                            </span>
                                                        </div>

                                                        <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
                                                            <div
                                                                className={`h-full rounded-full ${item.accuracy < 60
                                                                    ? "bg-red-500"
                                                                    : item.accuracy < 80
                                                                        ? "bg-yellow-500"
                                                                        : "bg-green-500"
                                                                    }`}
                                                                style={{
                                                                    width: `${Math.min(100, Math.max(0, Number(item.accuracy) || 0))}%`
                                                                }}
                                                            />
                                                        </div>
                                                    </div>

                                                    {/* REASON */}
                                                    {item.reason && (
                                                        <div className="mb-4">
                                                            <p className="text-xs text-gray-500 uppercase tracking-wide mb-1">
                                                                Why this topic?
                                                            </p>

                                                            <p className="text-sm text-gray-300 leading-6">
                                                                {item.reason}
                                                            </p>
                                                        </div>
                                                    )}

                                                    {/* STUDY PLAN */}
                                                    <div className="mb-4">

                                                        <h4 className="text-sm font-semibold flex items-center gap-2 mb-3">
                                                            <Target
                                                                size={17}
                                                                className="text-purple-400"
                                                            />
                                                            Your Study Plan
                                                        </h4>

                                                        <div className="space-y-3">
                                                            {Array.isArray(item.studyPlan) &&
                                                                item.studyPlan.map((step, stepIndex) => (
                                                                    <div
                                                                        key={stepIndex}
                                                                        className="flex gap-3 text-sm text-gray-300"
                                                                    >
                                                                        <span className="bg-purple-600/20 text-purple-300 w-6 h-6 rounded-full flex items-center justify-center text-xs shrink-0">
                                                                            {stepIndex + 1}
                                                                        </span>

                                                                        <p className="leading-6">
                                                                            {step}
                                                                        </p>
                                                                    </div>
                                                                ))}
                                                        </div>
                                                    </div>

                                                    {/* DAILY MISSION */}
                                                    <div className="bg-green-500/10 border border-green-500/20 rounded-xl p-4 mb-4">

                                                        <div className="flex items-center gap-2 text-green-400 mb-2">
                                                            <CheckCircle2 size={18} />

                                                            <h4 className="font-semibold text-sm">
                                                                Today's Daily Mission
                                                            </h4>
                                                        </div>

                                                        <p className="text-gray-200 text-sm leading-6">
                                                            {item.dailyMission}
                                                        </p>
                                                    </div>

                                                    {/* TIME */}
                                                    <div className="flex items-center gap-2 text-gray-400 text-sm">
                                                        <Clock
                                                            size={17}
                                                            className="text-purple-400"
                                                        />

                                                        Estimated Study Time:

                                                        <span className="text-white font-medium">
                                                            {item.estimatedMinutes} minutes
                                                        </span>
                                                    </div>


                                                    {/* ADD MISSION TO MY GOALS */}
                                                    <div className="mt-5 pt-4 border-t border-white/10">

                                                        <label className="block text-sm text-gray-300 mb-2">
                                                            Select Your GrowthQuest Goal
                                                        </label>

                                                        <select
                                                            value={selectedGoals[index] || ""}
                                                            onChange={(e) =>
                                                                setSelectedGoals((prev) => ({
                                                                    ...prev,
                                                                    [index]: e.target.value
                                                                }))
                                                            }
                                                            disabled={addingMission[index] || addedMissions[index]}
                                                            className="w-full bg-[#15151f] border border-white/10 rounded-xl px-4 py-3 text-white outline-none focus:border-purple-500"
                                                        >
                                                            <option value="">Choose a Goal</option>

                                                            {myGoals.map((goal) => (
                                                                <option key={goal._id} value={goal._id}>
                                                                    {goal.title} ({goal.status})
                                                                </option>
                                                            ))}
                                                        </select>

                                                        {goalLoadError && (
                                                            <p className="text-red-400 text-xs mt-2">
                                                                {goalLoadError}
                                                            </p>
                                                        )}

                                                        {!goalLoadError && myGoals.length === 0 && (
                                                            <p className="text-yellow-400 text-xs mt-2">
                                                                No active goals found. Please create a goal first.
                                                            </p>
                                                        )}

                                                        <button
                                                            onClick={() => addMissionToGoal(item, index)}
                                                            disabled={
                                                                !selectedGoals[index] ||
                                                                addingMission[index] ||
                                                                addedMissions[index] ||
                                                                myGoals.length === 0
                                                            }
                                                            className="w-full mt-3 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl py-3 font-semibold flex items-center justify-center gap-2 transition"
                                                        >
                                                            {addingMission[index] ? (
                                                                <>
                                                                    <Loader2 size={18} className="animate-spin" />
                                                                    Adding Mission...
                                                                </>
                                                            ) : addedMissions[index] ? (
                                                                <>
                                                                    <CheckCircle2 size={18} />
                                                                    Mission Added Successfully
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <Target size={18} />
                                                                    Add Mission to My Goals
                                                                </>
                                                            )}
                                                        </button>

                                                    </div>


                                                </div>
                                            ))}

                                        </div>
                                    </div>
                                )}
                        </>
                    )}

                </section>

                {/* CHAT + SUGGESTIONS */}
                <div className="grid lg:grid-cols-[1fr_280px] gap-6">

                    {/* CHAT SECTION */}
                    <section className="bg-[#15151f] border border-white/10 rounded-2xl overflow-hidden flex flex-col min-h-[650px]">

                        <div className="p-5 border-b border-white/10 flex items-center gap-3">

                            <div className="bg-purple-600/20 p-3 rounded-xl">
                                <Bot
                                    className="text-purple-400"
                                    size={25}
                                />
                            </div>

                            <div>
                                <h2 className="font-semibold">
                                    GrowthQuest Assistant
                                </h2>

                                <p className="text-green-400 text-xs">
                                    Your learning companion
                                </p>
                            </div>
                        </div>

                        {/* CHAT MESSAGES */}
                        <div className="flex-1 p-5 space-y-5 overflow-y-auto max-h-[480px]">

                            {historyLoading ? (
                                <div className="flex items-center justify-center gap-3 text-purple-300 py-10">
                                    <Loader2
                                        className="animate-spin"
                                        size={22}
                                    />

                                    Loading your previous conversations...
                                </div>
                            ) : (
                                messages.map((item, index) => (
                                    <div
                                        key={index}
                                        className={`flex gap-3 ${item.role === "user"
                                            ? "justify-end"
                                            : ""
                                            }`}
                                    >
                                        {item.role === "assistant" && (
                                            <div className="bg-purple-600/20 p-2 rounded-lg h-fit">
                                                <Bot
                                                    size={19}
                                                    className="text-purple-400"
                                                />
                                            </div>
                                        )}

                                        <div
                                            className={`max-w-[85%] rounded-2xl p-4 text-sm leading-6 whitespace-pre-wrap ${item.role === "user"
                                                ? "bg-purple-600 text-white"
                                                : "bg-[#222230] text-gray-200"
                                                }`}
                                        >
                                            {item.content}
                                        </div>

                                        {item.role === "user" && (
                                            <div className="bg-white/10 p-2 rounded-lg h-fit">
                                                <User size={19} />
                                            </div>
                                        )}
                                    </div>
                                ))
                            )}

                            {loading && (
                                <div className="flex items-center gap-3 text-purple-300 text-sm">
                                    <Loader2
                                        className="animate-spin"
                                        size={20}
                                    />

                                    AI Mentor is thinking...
                                </div>
                            )}

                            <div ref={messagesEndRef} />
                        </div>

                        {/* MESSAGE INPUT */}
                        <div className="p-5 border-t border-white/10">

                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    sendMessage();
                                }}
                                className="flex gap-3"
                            >
                                <input
                                    value={message}
                                    onChange={(e) =>
                                        setMessage(e.target.value)
                                    }
                                    placeholder="Ask your AI Mentor anything..."
                                    disabled={historyLoading || loading}
                                    className="flex-1 min-w-0 bg-[#222230] border border-white/10 rounded-xl px-4 py-3 outline-none focus:border-purple-500 disabled:opacity-50"
                                />

                                <button
                                    type="submit"
                                    disabled={
                                        loading ||
                                        historyLoading ||
                                        !message.trim()
                                    }
                                    className="bg-purple-600 hover:bg-purple-700 disabled:opacity-50 px-5 rounded-xl"
                                >
                                    <Send size={20} />
                                </button>
                            </form>
                        </div>
                    </section>

                    {/* SUGGESTIONS */}
                    <aside className="space-y-5">

                        <div className="bg-[#15151f] border border-white/10 rounded-2xl p-5">

                            <div className="flex items-center gap-2 mb-4">
                                <Lightbulb className="text-yellow-400" />

                                <h3 className="font-semibold">
                                    Suggested Questions
                                </h3>
                            </div>

                            <div className="space-y-3">
                                {suggestions.map((item) => (
                                    <button
                                        key={item}
                                        onClick={() => sendMessage(item)}
                                        disabled={loading || historyLoading}
                                        className="w-full text-left text-sm text-gray-300 bg-[#222230] hover:bg-purple-600/20 border border-white/5 rounded-xl p-3 transition disabled:opacity-50"
                                    >
                                        {item}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* GROWTH CARD */}
                        <div className="bg-gradient-to-br from-purple-900/50 to-[#15151f] border border-purple-500/20 rounded-2xl p-5">

                            <Trophy
                                className="text-purple-300 mb-3"
                                size={26}
                            />

                            <h3 className="font-semibold mb-2">
                                Keep Growing!
                            </h3>

                            <p className="text-gray-400 text-sm leading-6">
                                Every small step brings you closer to
                                your big goal. Stay consistent and
                                keep learning.
                            </p>
                        </div>
                    </aside>

                </div>
            </div>
        </main>
    );
}
