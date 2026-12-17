"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { useEffect, useState } from "react";
import {
    BookOpen,
    Upload,
    FileText,
    Search,
    Trash2,
    Download,
    Sparkles,
    Loader2,
    FolderOpen,
    MessageCircle,
    Brain,
    Send,
    X,
    Trophy,
    RotateCcw,
    ChevronDown,
} from "lucide-react";



const API_ROOT = (
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"
)
    .replace(/\/+$/, "")
    .replace(/\/api$/, "");

const API = `${API_ROOT}/api`;

const SERVER_URL = API_ROOT;


export default function LearningLibraryPage() {
    const [files, setFiles] = useState([]);
    const [search, setSearch] = useState("");
    const [selectedFile, setSelectedFile] = useState(null);

    // AI QUIZ STATES
    const [quizQuestions, setQuizQuestions] = useState([]);
    const [quizAnswers, setQuizAnswers] = useState({});
    const [quizSubmitted, setQuizSubmitted] = useState(false);
    const [quizLoading, setQuizLoading] = useState(false);
    const [quizError, setQuizError] = useState("");

    const [quizId, setQuizId] = useState(null);
    const [quizResult, setQuizResult] = useState(null);
    const [quizSubmitting, setQuizSubmitting] = useState(false);

    // QUIZ HISTORY STATES
    const [quizHistory, setQuizHistory] = useState([]);

    const [weakTopics, setWeakTopics] = useState([]);
    const [weakTopicsLoading, setWeakTopicsLoading] = useState(false);
    const [weakTopicsError, setWeakTopicsError] = useState("");

    const [showWeakTopics, setShowWeakTopics] = useState(false);
    const [showQuizHistory, setShowQuizHistory] = useState(false);

    const [quizStats, setQuizStats] = useState(null);
    const [historyLoading, setHistoryLoading] = useState(false);
    const [historyError, setHistoryError] = useState("");
    const [weeklyPerformance, setWeeklyPerformance] = useState([]);

    const [loading, setLoading] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState("");

    // AI PDF Reader states
    const [activePDF, setActivePDF] = useState(null);
    const [question, setQuestion] = useState("");
    const [aiReply, setAiReply] = useState("");
    const [aiLoading, setAiLoading] = useState(false);
    const [aiError, setAiError] = useState("");

    const getHeaders = () => ({
        Authorization: `Bearer ${localStorage.getItem("gq_token")}`,
    });

    const loadFiles = async () => {
        try {
            setLoading(true);
            setError("");

            const response = await fetch(`${API}/library/all`, {
                headers: getHeaders(),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Unable to load files");
            }

            setFiles(data.files || []);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };


    // LOAD QUIZ HISTORY
    const loadQuizHistory = async () => {
        try {
            setHistoryLoading(true);
            setHistoryError("");

            const response = await fetch(
                `${API}/ai/pdf/quiz/history`,
                {
                    headers: getHeaders()
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Unable to load quiz history"
                );
            }

            setQuizHistory(data.history || []);
            setQuizStats(data.statistics || null);

        } catch (err) {
            setHistoryError(err.message);
        } finally {
            setHistoryLoading(false);
        }
    };


    // LOAD AI WEAK TOPICS
    const loadWeakTopics = async () => {
        try {
            setWeakTopicsLoading(true);
            setWeakTopicsError("");

            const response = await fetch(
                `${API}/ai/pdf/quiz/weak-topics`,
                {
                    headers: getHeaders()
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Unable to load weak topics"
                );
            }

            setWeakTopics(data.topics || []);

        } catch (err) {
            setWeakTopicsError(err.message);
        } finally {
            setWeakTopicsLoading(false);
        }
    };

    useEffect(() => {
        loadFiles();
        loadQuizHistory();
        loadWeakTopics();
    }, []);

    const uploadFile = async () => {
        if (!selectedFile) return;

        try {
            setUploading(true);
            setError("");

            const formData = new FormData();
            formData.append("file", selectedFile);

            const response = await fetch(`${API}/library/upload`, {
                method: "POST",
                headers: getHeaders(),
                body: formData,
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Upload failed");
            }

            setSelectedFile(null);
            await loadFiles();
        } catch (err) {
            setError(err.message);
        } finally {
            setUploading(false);
        }
    };

    const deleteFile = async (id) => {
        if (!window.confirm("Are you sure you want to delete this file?")) {
            return;
        }

        try {
            const response = await fetch(`${API}/library/${id}`, {
                method: "DELETE",
                headers: getHeaders(),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Delete failed");
            }

            if (activePDF?._id === id) {
                setActivePDF(null);
                setAiReply("");
            }

            await loadFiles();
        } catch (err) {
            setError(err.message);
        }
    };

    // OPEN AI READER
    const openAIReader = (file) => {
        setActivePDF(file);
        setQuestion("");
        setAiReply("");
        setAiError("");
    };

    // ASK AI ABOUT PDF
    const askPDF = async (mode, customQuestion = "") => {
        if (!activePDF) return;

        try {
            setAiLoading(true);
            setAiError("");
            setAiReply("");

            const response = await fetch(
                `${API}/ai/pdf/${activePDF._id}/ask`,
                {
                    method: "POST",
                    headers: {
                        ...getHeaders(),
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        mode,
                        question: customQuestion,
                    }),
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "AI request failed");
            }

            setAiReply(data.reply || "AI did not return an answer.");
        } catch (err) {
            setAiError(err.message);
        } finally {
            setAiLoading(false);
        }
    };

    // GENERATE QUIZ FROM PDF
    const generateQuiz = async (file) => {
        try {
            setActivePDF(file);
            setQuizLoading(true);
            setQuizError("");
            setQuizQuestions([]);
            setQuizAnswers({});
            setQuizSubmitted(false);



            const response = await fetch(
                `${API}/ai/pdf/${file._id}/quiz`,
                {
                    method: "POST",
                    headers: {
                        ...getHeaders(),
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        questionCount: 5,
                    }),
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Quiz generation failed");
            }

            setQuizId(data.quizId);
            setQuizQuestions(data.questions || []);

        } catch (err) {
            setQuizError(err.message);
        } finally {
            setQuizLoading(false);
        }
    };

    // SELECT ANSWER
    const selectQuizAnswer = (questionIndex, optionIndex) => {
        if (quizSubmitted) return;

        setQuizAnswers((prev) => ({
            ...prev,
            [questionIndex]: optionIndex,
        }));
    };




    // SUBMIT QUIZ TO BACKEND
    const submitQuiz = async () => {
        if (Object.keys(quizAnswers).length !== quizQuestions.length) {
            setQuizError("Please answer all questions before submitting.");
            return;
        }

        if (!quizId) {
            setQuizError("Quiz session not found. Generate a new quiz.");
            return;
        }

        try {
            setQuizSubmitting(true);
            setQuizError("");

            const answers = quizQuestions.map(
                (_, index) => quizAnswers[index]
            );

            const response = await fetch(
                `${API}/ai/pdf/quiz/${quizId}/submit`,
                {
                    method: "POST",
                    headers: {
                        ...getHeaders(),
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({ answers })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Quiz submission failed");
            }

            setQuizResult(data);
            setQuizSubmitted(true);

            loadQuizHistory();

            loadWeakTopics();

        } catch (err) {
            setQuizError(err.message);
        } finally {
            setQuizSubmitting(false);
        }
    };

    // RESET QUIZ
    const resetQuiz = () => {
        if (activePDF) {
            generateQuiz(activePDF);
        }
    };




    const filteredFiles = files.filter((file) =>
        file.originalName?.toLowerCase().includes(search.toLowerCase())
    );

    const pdfFiles = files.filter((file) =>
        file.originalName?.toLowerCase().endsWith(".pdf")
    );


    // WEEKLY QUIZ PERFORMANCE
    useEffect(() => {
        const performance = Array.from({ length: 7 }, (_, index) => {
            const date = new Date();
            date.setHours(0, 0, 0, 0);
            date.setDate(date.getDate() - (6 - index));

            const nextDate = new Date(date);
            nextDate.setDate(nextDate.getDate() + 1);

            const dayQuizzes = quizHistory.filter((quiz) => {
                const submittedDate = new Date(quiz.submittedAt);

                return submittedDate >= date && submittedDate < nextDate;
            });

            const totalQuestions = dayQuizzes.reduce(
                (sum, quiz) => sum + (quiz.totalQuestions || 0),
                0
            );

            const correctAnswers = dayQuizzes.reduce(
                (sum, quiz) => sum + (quiz.score || 0),
                0
            );

            return {
                day: date.toLocaleDateString("en-US", {
                    weekday: "short"
                }),
                percentage: totalQuestions > 0
                    ? Math.round((correctAnswers / totalQuestions) * 100)
                    : 0,
                quizzes: dayQuizzes.length
            };
        });

        setWeeklyPerformance(performance);
    }, [quizHistory]);

    return (
        <main className="min-h-screen bg-[#09090f] text-white p-5 md:p-8">
            <div className="max-w-6xl mx-auto">

                {/* HEADER */}
                <div className="flex items-center gap-3 mb-8">
                    <div className="bg-purple-600 p-3 rounded-xl">
                        <BookOpen size={26} />
                    </div>

                    <div>
                        <p className="text-gray-500 text-sm">
                            GrowthQuest / Workspace
                        </p>
                        <h1 className="text-3xl font-bold">
                            Learning Library
                        </h1>
                        <p className="text-gray-400 text-sm mt-1">
                            Your personal learning resources
                        </p>
                    </div>
                </div>

                {/* STATS */}
                <div className="grid sm:grid-cols-3 gap-4 mb-6">
                    <div className="bg-[#15151f] border border-white/10 rounded-xl p-5">
                        <FileText className="text-purple-400 mb-3" />
                        <p className="text-gray-400 text-sm">Total Resources</p>
                        <h2 className="text-3xl font-bold mt-1">
                            {files.length}
                        </h2>
                    </div>

                    <div className="bg-[#15151f] border border-white/10 rounded-xl p-5">
                        <FolderOpen className="text-blue-400 mb-3" />
                        <p className="text-gray-400 text-sm">PDF Documents</p>
                        <h2 className="text-3xl font-bold mt-1">
                            {pdfFiles.length}
                        </h2>
                    </div>

                    <div className="bg-[#15151f] border border-white/10 rounded-xl p-5">
                        <Sparkles className="text-yellow-400 mb-3" />
                        <p className="text-gray-400 text-sm">AI Study Tools</p>
                        <h2 className="text-lg font-bold mt-2">
                            PDF AI Reader Active
                        </h2>
                    </div>

                </div>

                {/* QUIZ PERFORMANCE DASHBOARD */}
                <section className="bg-[#15151f] border border-purple-500/30 rounded-2xl p-6 mb-6">

                    <div className="flex items-center justify-between gap-3 mb-6">
                        <div>
                            <h2 className="text-xl font-bold flex items-center gap-2">
                                <Trophy className="text-yellow-400" />
                                Quiz Performance
                            </h2>
                            <p className="text-gray-400 text-sm mt-1">
                                Track your learning progress and achievements.
                            </p>
                        </div>

                        <button
                            onClick={loadQuizHistory}
                            disabled={historyLoading}
                            className="px-4 py-2 rounded-lg bg-purple-600/20 text-purple-300 hover:bg-purple-600 hover:text-white text-sm disabled:opacity-50"
                        >
                            {historyLoading ? "Loading..." : "Refresh"}
                        </button>
                    </div>

                    {historyError && (
                        <p className="text-red-400 text-sm mb-4">
                            {historyError}
                        </p>
                    )}

                    {historyLoading && !quizStats ? (
                        <div className="text-center py-8 text-purple-300">
                            <Loader2 className="animate-spin mx-auto mb-2" />
                            Loading quiz performance...
                        </div>
                    ) : (
                        <>
                            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">

                                <div className="bg-[#222230] rounded-xl p-5 border border-white/5">
                                    <Brain className="text-blue-400 mb-3" />
                                    <p className="text-gray-400 text-sm">Total Quizzes</p>
                                    <h3 className="text-3xl font-bold mt-1">
                                        {quizStats?.totalQuizzes ?? 0}
                                    </h3>
                                </div>

                                <div className="bg-[#222230] rounded-xl p-5 border border-white/5">
                                    <Sparkles className="text-purple-400 mb-3" />
                                    <p className="text-gray-400 text-sm">Average Score</p>
                                    <h3 className="text-3xl font-bold mt-1">
                                        {quizStats?.averageScore ?? 0}%
                                    </h3>
                                </div>

                                <div className="bg-[#222230] rounded-xl p-5 border border-white/5">
                                    <Trophy className="text-yellow-400 mb-3" />
                                    <p className="text-gray-400 text-sm">Best Quiz Score</p>
                                    <h3 className="text-3xl font-bold mt-1">
                                        {quizStats?.bestQuiz?.percentage ?? 0}%
                                    </h3>
                                </div>

                                <div className="bg-[#222230] rounded-xl p-5 border border-white/5">
                                    <Sparkles className="text-yellow-300 mb-3" />
                                    <p className="text-gray-400 text-sm">Total Quiz XP</p>
                                    <h3 className="text-3xl font-bold mt-1">
                                        {quizStats?.totalXP ?? 0}
                                    </h3>
                                </div>

                            </div>

                            <div className="mt-5 bg-purple-600/10 border border-purple-500/20 rounded-xl p-4">
                                <p className="text-gray-400 text-sm">
                                    Questions attempted:{" "}
                                    <span className="text-white font-bold">
                                        {quizStats?.totalQuestions ?? 0}
                                    </span>
                                </p>

                                <p className="text-gray-400 text-sm mt-2">
                                    Correct answers:{" "}
                                    <span className="text-green-400 font-bold">
                                        {quizStats?.totalCorrect ?? 0}
                                    </span>
                                </p>
                            </div>
                        </>
                    )}


                    {/* WEEKLY LEARNING ANALYTICS GRAPH */}
                    <div className="mt-8 bg-[#222230] border border-purple-500/20 rounded-xl p-5">

                        <div className="flex items-center gap-2 mb-2">
                            <Sparkles className="text-purple-400" size={21} />
                            <h3 className="text-lg font-bold">
                                Weekly Learning Analytics
                            </h3>
                        </div>

                        <p className="text-gray-400 text-sm mb-6">
                            Your quiz performance over the last 7 days.
                        </p>

                        <div className="flex items-end justify-between gap-3 h-52 border-b border-white/10 pb-2">

                            {weeklyPerformance.map((item, index) => (
                                <div
                                    key={index}
                                    className="flex-1 flex flex-col items-center justify-end h-full gap-2"
                                >
                                    <span className="text-xs text-purple-300 font-semibold">
                                        {item.percentage}%
                                    </span>

                                    <div className="w-full max-w-12 h-36 flex items-end">
                                        <div
                                            className="w-full bg-gradient-to-t from-purple-700 to-purple-400 rounded-t-lg transition-all duration-500"
                                            style={{
                                                height: `${item.percentage}%`,
                                                minHeight: item.percentage > 0 ? "6px" : "0px"
                                            }}
                                        />
                                    </div>

                                    <span className="text-gray-400 text-xs">
                                        {item.day}
                                    </span>

                                    <span className="text-gray-500 text-[10px]">
                                        {item.quizzes} quiz
                                    </span>
                                </div>
                            ))}

                        </div>

                        <div className="mt-4 flex justify-between text-sm">
                            <span className="text-gray-400">
                                Total quizzes this week
                            </span>

                            <span className="text-purple-300 font-bold">
                                {weeklyPerformance.reduce(
                                    (sum, item) => sum + item.quizzes,
                                    0
                                )}
                            </span>
                        </div>
                    </div>

                    {/* COLLAPSIBLE QUIZ HISTORY */}
                    <div className="mt-8">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-lg font-bold">Quiz History</h3>

                            <button
                                onClick={() => setShowQuizHistory(!showQuizHistory)}
                                className="p-2 rounded-lg bg-purple-600/20 text-purple-300 hover:bg-purple-600/40"
                                aria-label={showQuizHistory ? "Hide quiz history" : "Show quiz history"}
                            >
                                <ChevronDown
                                    className={`transition-transform duration-300 ${showQuizHistory ? "rotate-180" : ""
                                        }`}
                                />
                            </button>
                        </div>

                        {showQuizHistory && (
                            <>
                                {quizHistory.length === 0 && !historyLoading ? (
                                    <p className="text-gray-400 text-sm py-5 text-center">
                                        No completed quizzes yet. Generate your first AI quiz!
                                    </p>
                                ) : (
                                    <div className="space-y-3">
                                        {quizHistory.map((quiz) => (
                                            <div
                                                key={quiz._id}
                                                className="bg-[#222230] border border-white/5 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                                            >
                                                <div className="min-w-0">
                                                    <p className="font-semibold truncate">
                                                        {quiz.fileName || "PDF Quiz"}
                                                    </p>
                                                    <p className="text-gray-500 text-xs mt-1">
                                                        {quiz.submittedAt
                                                            ? new Date(quiz.submittedAt).toLocaleString()
                                                            : "Date unavailable"}
                                                    </p>
                                                </div>

                                                <div className="flex items-center gap-5">
                                                    <div>
                                                        <p className="text-gray-400 text-xs">Score</p>
                                                        <p className="font-bold text-purple-300">
                                                            {quiz.score}/{quiz.totalQuestions} ({quiz.percentage}%)
                                                        </p>
                                                    </div>
                                                    <div>
                                                        <p className="text-gray-400 text-xs">XP</p>
                                                        <p className="font-bold text-yellow-300">
                                                            +{quiz.xpEarned}
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </>
                        )}
                    </div>

                </section>



                {/* AI WEAK TOPICS DETECTOR */}
                <section className="bg-[#15151f] border border-red-500/20 rounded-2xl p-6 mb-6">
                    <div className="flex items-center justify-between gap-3">
                        <div>
                            <h2 className="text-xl font-bold flex items-center gap-2">
                                <Brain className="text-purple-400" />
                                AI Weak Topics Detector
                            </h2>
                            <p className="text-gray-400 text-sm mt-1">
                                Discover topics that need more practice.
                            </p>
                        </div>

                        <div className="flex items-center gap-2">
                            <button
                                onClick={loadWeakTopics}
                                disabled={weakTopicsLoading}
                                className="px-4 py-2 rounded-lg bg-purple-600/20 text-purple-300 hover:bg-purple-600 hover:text-white text-sm disabled:opacity-50"
                            >
                                {weakTopicsLoading ? "Loading..." : "Refresh"}
                            </button>

                            <button
                                onClick={() => setShowWeakTopics(!showWeakTopics)}
                                className="p-2 rounded-lg bg-purple-600/20 text-purple-300 hover:bg-purple-600/40"
                                aria-label={showWeakTopics ? "Hide weak topics" : "Show weak topics"}
                            >
                                <ChevronDown
                                    className={`transition-transform duration-300 ${showWeakTopics ? "rotate-180" : ""
                                        }`}
                                />
                            </button>
                        </div>
                    </div>

                    {showWeakTopics && (
                        <div className="mt-6">
                            {weakTopicsError && (
                                <p className="text-red-400 text-sm mb-4">
                                    {weakTopicsError}
                                </p>
                            )}

                            {weakTopicsLoading ? (
                                <div className="text-center py-8 text-purple-300">
                                    <Loader2 className="animate-spin mx-auto mb-2" />
                                    Analyzing your topics...
                                </div>
                            ) : weakTopics.length === 0 ? (
                                <div className="text-center py-8 bg-[#222230] rounded-xl">
                                    <Brain className="mx-auto text-purple-400 mb-3" size={32} />
                                    <p className="font-semibold">
                                        No topic data available yet.
                                    </p>
                                    <p className="text-gray-400 text-sm mt-2">
                                        Complete a new quiz to analyze your learning performance.
                                    </p>
                                </div>
                            ) : (
                                <>
                                    <div className="grid sm:grid-cols-2 gap-4 mb-5">
                                        <div className="bg-[#222230] rounded-xl p-4">
                                            <p className="text-gray-400 text-sm">Total Topics</p>
                                            <h3 className="text-3xl font-bold mt-1">
                                                {weakTopics.length}
                                            </h3>
                                        </div>

                                        <div className="bg-[#222230] rounded-xl p-4">
                                            <p className="text-gray-400 text-sm">Weak Topics</p>
                                            <h3 className="text-3xl font-bold mt-1 text-red-400">
                                                {weakTopics.filter(
                                                    (item) => item.status === "Weak"
                                                ).length}
                                            </h3>
                                        </div>
                                    </div>

                                    <div className="space-y-4">
                                        {weakTopics.map((item, index) => (
                                            <div
                                                key={`${item.topic}-${index}`}
                                                className="bg-[#222230] border border-white/5 rounded-xl p-5"
                                            >
                                                <div className="flex items-center justify-between gap-3 mb-3">
                                                    <div>
                                                        <h3 className="font-semibold text-white">
                                                            {item.topic}
                                                        </h3>
                                                        <p className="text-gray-500 text-xs mt-1">
                                                            {item.totalQuestions} questions attempted
                                                        </p>
                                                    </div>

                                                    <span
                                                        className={`text-xs font-bold px-3 py-1 rounded-full ${item.status === "Weak"
                                                            ? "bg-red-500/10 text-red-400"
                                                            : item.status === "Strong"
                                                                ? "bg-green-500/10 text-green-400"
                                                                : "bg-yellow-500/10 text-yellow-400"
                                                            }`}
                                                    >
                                                        {item.status}
                                                    </span>
                                                </div>

                                                <div className="flex justify-between text-sm mb-2">
                                                    <span className="text-gray-400">Accuracy</span>
                                                    <span className="font-bold text-purple-300">
                                                        {item.accuracy}%
                                                    </span>
                                                </div>

                                                <div className="w-full bg-[#09090f] rounded-full h-2 overflow-hidden">
                                                    <div
                                                        className={`h-2 rounded-full ${item.status === "Weak"
                                                            ? "bg-red-500"
                                                            : item.status === "Strong"
                                                                ? "bg-green-500"
                                                                : "bg-yellow-500"
                                                            }`}
                                                        style={{
                                                            width: `${Math.min(100, Math.max(0, item.accuracy))}%`,
                                                        }}
                                                    />
                                                </div>

                                                <div className="flex gap-5 mt-4 text-xs">
                                                    <span className="text-green-400">
                                                        Correct: {item.correctAnswers}
                                                    </span>
                                                    <span className="text-red-400">
                                                        Wrong: {item.wrongAnswers}
                                                    </span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </>
                            )}
                        </div>
                    )}
                </section>

                {/* UPLOAD */}
                <section className="bg-[#15151f] border border-purple-500/20 rounded-2xl p-6 mb-6">
                    <div className="flex items-center gap-3 mb-4">
                        <Upload className="text-purple-400" size={23} />
                        <div>
                            <h2 className="font-bold text-lg">
                                Upload Study Material
                            </h2>
                            <p className="text-gray-400 text-sm">
                                Add your PDFs and learning documents
                            </p>
                        </div>
                    </div>

                    <input
                        type="file"
                        accept=".pdf,.txt,.doc,.docx"
                        onChange={(e) =>
                            setSelectedFile(e.target.files?.[0] || null)
                        }
                        className="block w-full text-sm text-gray-300 file:mr-4 file:py-3 file:px-4 file:rounded-xl file:border-0 file:bg-purple-600 file:text-white hover:file:bg-purple-700"
                    />

                    {selectedFile && (
                        <p className="text-purple-300 text-sm mt-3">
                            Selected: {selectedFile.name}
                        </p>
                    )}

                    <button
                        onClick={uploadFile}
                        disabled={!selectedFile || uploading}
                        className="mt-4 flex items-center justify-center gap-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 px-6 py-3 rounded-xl font-semibold"
                    >
                        {uploading ? (
                            <>
                                <Loader2 className="animate-spin" size={18} />
                                Uploading...
                            </>
                        ) : (
                            <>
                                <Upload size={18} />
                                Upload Material
                            </>
                        )}
                    </button>
                </section>

                {/* AI PDF READER */}
                {activePDF && (
                    <section className="bg-[#15151f] border border-purple-500/30 rounded-2xl p-6 mb-6">

                        <div className="flex items-center justify-between gap-3 mb-5">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="bg-purple-600/20 p-3 rounded-xl">
                                    <Brain className="text-purple-400" size={25} />
                                </div>

                                <div className="min-w-0">
                                    <h2 className="text-xl font-bold">
                                        AI PDF Reader
                                    </h2>
                                    <p className="text-gray-400 text-sm truncate">
                                        {activePDF.originalName}
                                    </p>
                                </div>
                            </div>

                            <button
                                onClick={() => {
                                    setActivePDF(null);
                                    setAiReply("");
                                    setAiError("");
                                }}
                                className="p-2 hover:bg-white/10 rounded-lg"
                                title="Close AI Reader"
                            >
                                <X size={20} />
                            </button>
                            <button
                                onClick={() => generateQuiz(activePDF)}
                                disabled={quizLoading}
                                className="flex items-center gap-2 bg-blue-600/20 text-blue-300 hover:bg-blue-600 hover:text-white px-3 py-2 rounded-lg text-sm disabled:opacity-50"
                            >
                                <Brain size={17} />
                                AI Quiz
                            </button>
                        </div>

                        <p className="text-gray-400 text-sm mb-4">
                            Ask AI to summarize this PDF or explain any topic from it.
                        </p>

                        <button
                            onClick={() => askPDF("summary")}
                            disabled={aiLoading}
                            className="flex items-center gap-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 px-5 py-3 rounded-xl font-semibold"
                        >
                            {aiLoading ? (
                                <Loader2 className="animate-spin" size={18} />
                            ) : (
                                <Sparkles size={18} />
                            )}
                            Generate AI Summary
                        </button>

                        <div className="mt-6">
                            <label className="block text-sm text-gray-300 mb-2">
                                Ask a question about this PDF
                            </label>

                            <div className="flex flex-col sm:flex-row gap-3">
                                <input
                                    value={question}
                                    onChange={(e) => setQuestion(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter" && question.trim() && !aiLoading) {
                                            askPDF("question", question.trim());
                                        }
                                    }}
                                    placeholder="Example: Explain chapter 1 in simple words..."
                                    className="flex-1 bg-[#222230] border border-white/10 rounded-xl px-4 py-3 outline-none focus:border-purple-500"
                                />

                                <button
                                    onClick={() => askPDF("question", question.trim())}
                                    disabled={!question.trim() || aiLoading}
                                    className="flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 px-5 py-3 rounded-xl font-semibold"
                                >
                                    <Send size={17} />
                                    Ask AI
                                </button>
                            </div>
                        </div>

                        {aiError && (
                            <div className="mt-5 bg-red-500/10 border border-red-500/20 rounded-xl p-4 text-red-300 text-sm">
                                {aiError}
                            </div>
                        )}

                        {aiLoading && (
                            <div className="mt-6 flex items-center gap-3 text-purple-300">
                                <Loader2 className="animate-spin" />
                                AI is reading your PDF. Please wait...
                            </div>
                        )}

                        {aiReply && (
                            <div className="mt-6 bg-[#222230] border border-purple-500/20 rounded-xl p-5">
                                <div className="flex items-center gap-2 mb-4">
                                    <Sparkles className="text-yellow-400" size={19} />
                                    <h3 className="font-bold">AI Response</h3>
                                </div>

                                <div className="text-gray-200 text-sm leading-7 space-y-4">
                                    <ReactMarkdown
                                        remarkPlugins={[remarkGfm]}
                                        components={{
                                            h1: ({ children }) => (
                                                <h1 className="text-2xl font-bold text-white mt-6 mb-3">
                                                    {children}
                                                </h1>
                                            ),
                                            h2: ({ children }) => (
                                                <h2 className="text-xl font-bold text-purple-300 mt-6 mb-3">
                                                    {children}
                                                </h2>
                                            ),
                                            h3: ({ children }) => (
                                                <h3 className="text-lg font-semibold text-blue-300 mt-5 mb-2">
                                                    {children}
                                                </h3>
                                            ),
                                            p: ({ children }) => (
                                                <p className="mb-3 text-gray-300">
                                                    {children}
                                                </p>
                                            ),
                                            strong: ({ children }) => (
                                                <strong className="text-white font-bold">
                                                    {children}
                                                </strong>
                                            ),
                                            ul: ({ children }) => (
                                                <ul className="list-disc pl-6 space-y-2 mb-4">
                                                    {children}
                                                </ul>
                                            ),
                                            ol: ({ children }) => (
                                                <ol className="list-decimal pl-6 space-y-2 mb-4">
                                                    {children}
                                                </ol>
                                            ),
                                            li: ({ children }) => (
                                                <li className="text-gray-300 pl-1">
                                                    {children}
                                                </li>
                                            ),
                                            hr: () => (
                                                <hr className="border-white/10 my-6" />
                                            ),
                                            blockquote: ({ children }) => (
                                                <blockquote className="border-l-4 border-purple-500 pl-4 py-2 bg-purple-500/10 rounded-r-lg my-4">
                                                    {children}
                                                </blockquote>
                                            ),
                                            code: ({ children }) => (
                                                <code className="bg-black/40 text-purple-300 px-2 py-1 rounded">
                                                    {children}
                                                </code>
                                            ),
                                        }}
                                    >
                                        {aiReply}
                                    </ReactMarkdown>
                                </div>
                            </div>
                        )}
                    </section>
                )}

                {/* AI QUIZ GENERATOR */}
                {activePDF && (
                    <section className="bg-[#15151f] border border-blue-500/30 rounded-2xl p-6 mb-6">

                        <div className="flex items-center justify-between gap-3 mb-5">
                            <div className="flex items-center gap-3">
                                <div className="bg-blue-500/20 p-3 rounded-xl">
                                    <Brain className="text-blue-400" size={25} />
                                </div>

                                <div>
                                    <h2 className="text-xl font-bold">
                                        AI Quiz Generator
                                    </h2>
                                    <p className="text-gray-400 text-sm">
                                        {activePDF.originalName}
                                    </p>
                                </div>
                            </div>

                            <button
                                onClick={() => {
                                    setQuizQuestions([]);
                                    setQuizAnswers({});
                                    setQuizSubmitted(false);
                                    setQuizId(null);
                                    setQuizResult(null);
                                    setQuizError("");
                                }}
                                className="text-gray-400 hover:text-white"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        {quizLoading && (
                            <div className="text-center py-10">
                                <Loader2 className="animate-spin mx-auto text-blue-400 mb-3" size={32} />
                                <p className="text-blue-300 font-medium">
                                    AI is creating your quiz...
                                </p>
                                <p className="text-gray-500 text-sm mt-2">
                                    Reading PDF and preparing questions.
                                </p>
                            </div>
                        )}

                        {quizError && (
                            <div className="bg-red-500/10 border border-red-500/20 text-red-300 p-4 rounded-xl mb-4">
                                {quizError}
                            </div>
                        )}

                        {!quizLoading && quizQuestions.length === 0 && !quizError && (
                            <p className="text-gray-400 text-sm">
                                Click AI Quiz on a PDF to generate questions.
                            </p>
                        )}

                        {quizQuestions.length > 0 && (
                            <>
                                {!quizSubmitted ? (
                                    <div className="bg-blue-500/10 border border-blue-500/20 p-4 rounded-xl mb-6">
                                        <p className="text-blue-300 font-semibold">
                                            Your Learning Challenge
                                        </p>
                                        <p className="text-gray-400 text-sm mt-1">
                                            Answer all {quizQuestions.length} questions and check your score.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="bg-purple-600/10 border border-purple-500/30 rounded-xl p-6 text-center mb-6">
                                        <Trophy className="mx-auto text-yellow-400 mb-3" size={38} />

                                        <h3 className="text-2xl font-bold">
                                            Quiz Completed!
                                        </h3>

                                        <p className="text-4xl font-bold text-purple-300 mt-3">
                                            {quizResult?.score ?? 0}/{quizResult?.totalQuestions ?? quizQuestions.length}
                                        </p>

                                        <p className="text-gray-400 mt-2">
                                            {quizResult?.percentage ?? 0}% Score
                                        </p>

                                        <div className="mt-5 bg-yellow-500/10 border border-yellow-500/20 rounded-xl p-4">
                                            <p className="text-yellow-300 font-bold text-xl">
                                                +{quizResult?.xpEarned ?? 0} XP Earned
                                            </p>

                                            <p className="text-gray-300 text-sm mt-2">
                                                Total XP: {quizResult?.totalXP ?? 0}
                                            </p>

                                            <p className="text-purple-300 text-sm mt-1">
                                                Current Level: {quizResult?.currentLevel ?? 1}
                                            </p>
                                        </div>


                                        <p className="text-sm text-gray-300 mt-2">
                                            {quizResult?.score === quizResult?.totalQuestions
                                                ? "Excellent! Perfect score!"
                                                : quizResult?.percentage >= 60
                                                    ? "Good work! Keep learning."
                                                    : "Keep practicing. You can improve!"}
                                        </p>
                                    </div>
                                )}

                                <div className="space-y-6">
                                    {quizQuestions.map((item, index) => (
                                        <div
                                            key={index}
                                            className="bg-[#222230] border border-white/10 rounded-xl p-5"
                                        >
                                            <p className="text-purple-300 text-xs font-bold mb-2">
                                                QUESTION {index + 1} OF {quizQuestions.length}
                                            </p>

                                            <h3 className="font-semibold text-white text-base mb-4">
                                                {item.question}
                                            </h3>

                                            <div className="space-y-3">
                                                {item.options.map((option, optionIndex) => {
                                                    const selected =
                                                        quizAnswers[index] === optionIndex;

                                                    const correct =
                                                        quizResult?.results?.[index]?.correctIndex === optionIndex;

                                                    let optionStyle =
                                                        "border-white/10 bg-[#15151f] hover:border-purple-500";

                                                    if (!quizSubmitted && selected) {
                                                        optionStyle =
                                                            "border-purple-500 bg-purple-600/20";
                                                    }

                                                    if (quizSubmitted && correct) {
                                                        optionStyle =
                                                            "border-green-500 bg-green-500/10";
                                                    } else if (
                                                        quizSubmitted &&
                                                        selected &&
                                                        !correct
                                                    ) {
                                                        optionStyle =
                                                            "border-red-500 bg-red-500/10";
                                                    }

                                                    return (
                                                        <button
                                                            key={optionIndex}
                                                            disabled={quizSubmitted}
                                                            onClick={() =>
                                                                selectQuizAnswer(index, optionIndex)
                                                            }
                                                            className={`w-full text-left border rounded-xl p-3 text-sm transition ${optionStyle}`}
                                                        >
                                                            <span className="font-bold mr-3 text-purple-300">
                                                                {String.fromCharCode(65 + optionIndex)}.
                                                            </span>
                                                            {option}
                                                            {quizSubmitted && correct && (
                                                                <span className="text-green-400 ml-2">
                                                                    ✓ Correct
                                                                </span>
                                                            )}
                                                            {quizSubmitted && selected && !correct && (
                                                                <span className="text-red-400 ml-2">
                                                                    ✗ Incorrect
                                                                </span>
                                                            )}
                                                        </button>
                                                    );
                                                })}
                                            </div>

                                            {quizSubmitted && (
                                                <div className="mt-4 p-4 bg-purple-500/10 border border-purple-500/20 rounded-lg">
                                                    <p className="text-purple-300 font-semibold text-sm mb-2">
                                                        Explanation
                                                    </p>
                                                    <p className="text-gray-300 text-sm leading-6">
                                                        {quizResult?.results?.[index]?.explanation}
                                                    </p>
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>

                                {!quizSubmitted ? (
                                    <button
                                        onClick={submitQuiz}
                                        disabled={Object.keys(quizAnswers).length !== quizQuestions.length}
                                        className="w-full mt-6 bg-purple-600 hover:bg-purple-700 disabled:opacity-40 px-6 py-3 rounded-xl font-bold"
                                    >
                                        Submit Quiz
                                    </button>
                                ) : (
                                    <button
                                        onClick={resetQuiz}
                                        className="w-full mt-6 flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 px-6 py-3 rounded-xl font-bold"
                                    >
                                        <RotateCcw size={18} />
                                        Try Again
                                    </button>
                                )}
                            </>
                        )}
                    </section>
                )}


                {/* LIBRARY */}
                <section className="bg-[#15151f] border border-white/10 rounded-2xl p-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                        <div>
                            <h2 className="text-xl font-bold">
                                My Study Materials
                            </h2>
                            <p className="text-gray-400 text-sm mt-1">
                                All your uploaded resources in one place
                            </p>
                        </div>

                        <div className="relative">
                            <Search
                                className="absolute left-3 top-3 text-gray-500"
                                size={18}
                            />
                            <input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search materials..."
                                className="bg-[#222230] border border-white/10 rounded-xl pl-10 pr-4 py-2.5 outline-none focus:border-purple-500"
                            />
                        </div>
                    </div>

                    {error && (
                        <p className="text-red-400 text-sm mb-4">
                            {error}
                        </p>
                    )}

                    {loading ? (
                        <div className="text-center py-12 text-purple-300">
                            <Loader2 className="animate-spin mx-auto mb-3" />
                            Loading your library...
                        </div>
                    ) : filteredFiles.length === 0 ? (
                        <div className="text-center py-14">
                            <div className="bg-purple-600/10 p-5 rounded-2xl inline-block mb-4">
                                <FolderOpen
                                    size={35}
                                    className="text-purple-400"
                                />
                            </div>

                            <h3 className="text-lg font-semibold">
                                No Study Materials Yet
                            </h3>

                            <p className="text-gray-400 text-sm mt-2">
                                Upload your first PDF or learning document.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {filteredFiles.map((file) => {
                                const isPDF = file.originalName
                                    ?.toLowerCase()
                                    .endsWith(".pdf");

                                return (
                                    <div
                                        key={file._id}
                                        className="flex flex-col sm:flex-row sm:items-center gap-3 bg-[#222230] border border-white/5 rounded-xl p-4"
                                    >
                                        <div className="flex items-center gap-3 flex-1 min-w-0">
                                            <FileText
                                                className="text-purple-400 shrink-0"
                                                size={25}
                                            />

                                            <div className="min-w-0">
                                                <p className="font-medium truncate">
                                                    {file.originalName}
                                                </p>
                                                <p className="text-gray-500 text-xs mt-1">
                                                    {file.mimeType || "Document"}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-2 flex-wrap">
                                            {isPDF && (
                                                <button
                                                    onClick={() => openAIReader(file)}
                                                    className="flex items-center gap-2 bg-purple-600/20 text-purple-300 hover:bg-purple-600 hover:text-white px-3 py-2 rounded-lg text-sm"
                                                >
                                                    <Sparkles size={17} />
                                                    AI Reader
                                                </button>
                                            )}

                                            {file.fileUrl && (
                                                <a
                                                    href={`${SERVER_URL}${file.fileUrl}`}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="p-2 text-blue-400 hover:bg-blue-500/10 rounded-lg"
                                                    title="Open or download file"
                                                >
                                                    <Download size={19} />
                                                </a>
                                            )}

                                            <button
                                                onClick={() => deleteFile(file._id)}
                                                className="p-2 text-red-400 hover:bg-red-500/10 rounded-lg"
                                                title="Delete file"
                                            >
                                                <Trash2 size={19} />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </section>
            </div>
        </main>
    );
}