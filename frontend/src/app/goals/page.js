"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
    Target,
    Plus,
    CalendarDays,
    CheckCircle2,
    Circle,
    ArrowLeft,
    RefreshCw,
    Pencil,
    Trash2,
    X,
    Trophy,
    Sparkles,
    Clock
} from "lucide-react";

const API = `${process.env.NEXT_PUBLIC_API_URL}/api`;


const getAuthHeaders = () => ({
    "Content-Type": "application/json",
    Authorization: `Bearer ${localStorage.getItem("gq_token")}`
});

export default function MyGoalsPage() {
    const router = useRouter();

    const [goals, setGoals] = useState([]);
    const [goalFilter, setGoalFilter] = useState("active");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [expandedGoal, setExpandedGoal] = useState(null);

    const [editGoal, setEditGoal] = useState(null);
    const [editForm, setEditForm] = useState({});
    const [saving, setSaving] = useState(false);
    const [deleting, setDeleting] = useState(null);
    const [updatingTask, setUpdatingTask] = useState(null);

    const [addTaskGoal, setAddTaskGoal] = useState(null);
    // EDIT TASK STATES
    const [editTaskData, setEditTaskData] = useState(null);
    const [editTaskForm, setEditTaskForm] = useState({});
    const [savingTask, setSavingTask] = useState(false);

    const [achievementPopup, setAchievementPopup] = useState([]);


    const [taskForm, setTaskForm] = useState({
        title: "",
        topic: "",
        description: "",
        estimatedMinutes: 60,
        deadline: "",
        priority: "Medium"
    });
    const [addingTask, setAddingTask] = useState(false);

    async function loadGoals() {
        try {
            setLoading(true);
            setError("");

            const response = await fetch(`${API}/goals/all`, {
                method: "GET",
                headers: getAuthHeaders()
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Failed to load goals");
            }


            setGoals(data.goals || []);

        } catch (err) {
            setError(err.message || "Failed to load goals");
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadGoals();
    }, []);

    function getProgress(goal) {
        const tasks = goal.tasks || [];

        if (!tasks.length) return 0;

        const completed = tasks.filter(
            (task) => task.status === "completed"
        ).length;

        return Math.round((completed / tasks.length) * 100);
    }

    // CHECK WHETHER A GOAL IS COMPLETED
    function isGoalCompleted(goal) {
        const tasks = goal.tasks || [];

        return (
            goal.status === "completed" ||
            (tasks.length > 0 && getProgress(goal) === 100)
        );
    }

    // FILTER GOALS
    const activeGoals = goals.filter(
        goal => !isGoalCompleted(goal)
    );

    const completedGoals = goals.filter(
        goal => isGoalCompleted(goal)
    );

    const filteredGoals =
        goalFilter === "active"
            ? activeGoals
            : completedGoals;

    // AI MISSION PROGRESS TRACKER
    const allTasks = goals.flatMap((goal) => goal.tasks || []);

    const aiMissions = allTasks.filter(
        (task) => task.source === "ai"
    );

    const completedAIMissions = aiMissions.filter(
        (task) => task.status === "completed"
    );

    const pendingAIMissions = aiMissions.filter(
        (task) => task.status === "pending"
    );

    const aiMissionProgress = aiMissions.length > 0
        ? Math.round(
            (completedAIMissions.length / aiMissions.length) * 100
        )
        : 0;

    const aiMissionXP = completedAIMissions.length * 10;


    async function completeTask(goal, task) {
        if (task.status === "completed" || updatingTask) return;

        try {
            setUpdatingTask(task._id);
            setError("");

            const response = await fetch(
                `${API}/goals/${goal._id}/tasks/${task._id}/complete`,
                {
                    method: "PATCH",
                    headers: getAuthHeaders()
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Could not complete task.");
            }

            // Popup only for newly unlocked achievements
            if (data.newlyUnlocked?.length > 0) {
                setAchievementPopup(data.newlyUnlocked);
            }

            await loadGoals();

        } catch (err) {
            setError(err.message || "Could not complete task.");
        } finally {
            setUpdatingTask(null);
        }
    }

    function openEditGoal(goal) {
        setEditGoal(goal);

        setEditForm({
            title: goal.title || "",
            description: goal.description || "",
            goalType: goal.goalType || "General",
            deadline: goal.deadline
                ? new Date(goal.deadline).toISOString().slice(0, 10)
                : "",
            priority: goal.priority || "Medium",
            dailyAvailableMinutes: goal.dailyAvailableMinutes || 120
        });
    }

    async function handleUpdateGoal(e) {
        e.preventDefault();

        if (!editGoal || !editGoal._id) {
            alert("Goal not defined. Please close and reopen Edit Goal.");
            return;
        }

        try {
            setSaving(true);

            const response = await fetch(
                `${API}/goals/${editGoal._id}/update`,
                {
                    method: "PATCH",
                    headers: getAuthHeaders(),
                    body: JSON.stringify(editForm)
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Goal update failed");
            }

            setEditGoal(null);
            await loadGoals();

            alert("Goal updated successfully!");

        } catch (err) {
            alert(err.message || "Goal update failed");
        } finally {
            setSaving(false);
        }
    }

    async function handleDeleteGoal(goal) {
        const confirmed = window.confirm(
            `Are you sure you want to delete "${goal.title}" and all its tasks?`
        );

        if (!confirmed) return;

        try {
            setDeleting(goal._id);
            setError("");

            const token = localStorage.getItem("gq_token");

            if (!token) {
                router.push("/login");
                return;
            }

            const response = await fetch(
                `${API}/goals/${goal._id}`,
                {
                    method: "DELETE",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Goal deletion failed");
            }

            // Remove deleted goal from UI immediately
            setGoals((previousGoals) =>
                previousGoals.filter((item) => item._id !== goal._id)
            );

            if (expandedGoal === goal._id) {
                setExpandedGoal(null);
            }

            alert("Goal deleted successfully!");

        } catch (err) {
            setError(err.message || "Goal deletion failed.");
        } finally {
            setDeleting(null);
        }
    }

    function openAddTask(goal) {
        setAddTaskGoal(goal);

        setTaskForm({
            title: "",
            topic: "",
            description: "",
            estimatedMinutes: 60,
            deadline: goal.deadline
                ? new Date(goal.deadline).toISOString().slice(0, 10)
                : "",
            priority: goal.priority || "Medium"
        });
    }


    function openEditTask(goal, task) {
        setEditTaskData({ goal, task });

        setEditTaskForm({
            title: task.title || "",
            topic: task.topic || "",
            description: task.description || "",
            scheduleType: task.scheduleType || "flexible",
            estimatedMinutes: task.estimatedMinutes || 60,
            fixedStartTime: task.fixedStartTime || "06:00",
            fixedEndTime: task.fixedEndTime || "06:30",
            repeatDays: task.repeatDays || [],
            deadline: task.deadline
                ? new Date(task.deadline).toISOString().slice(0, 10)
                : "",
            priority: task.priority || "Medium"
        });
    }

    async function handleUpdateTask(e) {
        e.preventDefault();

        if (!editTaskData) return;

        try {
            setSavingTask(true);

            const { goal, task } = editTaskData;

            const response = await fetch(
                `${API}/goals/${goal._id}/tasks/${task._id}/update`,
                {
                    method: "PATCH",
                    headers: getAuthHeaders(),
                    body: JSON.stringify({
                        ...editTaskForm,
                        estimatedMinutes:
                            editTaskForm.scheduleType === "fixed"
                                ? (
                                    Number(editTaskForm.fixedEndTime.slice(0, 2)) * 60 +
                                    Number(editTaskForm.fixedEndTime.slice(3)) -
                                    Number(editTaskForm.fixedStartTime.slice(0, 2)) * 60 -
                                    Number(editTaskForm.fixedStartTime.slice(3))
                                )
                                : Number(editTaskForm.estimatedMinutes)
                    })
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Task update failed");
            }

            setEditTaskData(null);
            await loadGoals();

            alert("Task updated successfully!");
        } catch (err) {
            alert(err.message);
        } finally {
            setSavingTask(false);
        }
    }


    async function handleAddTask(e) {
        e.preventDefault();

        try {
            setAddingTask(true);

            const response = await fetch(
                `${API}/goals/${addTaskGoal._id}/tasks`,
                {
                    method: "POST",
                    headers: getAuthHeaders(),
                    body: JSON.stringify(taskForm)
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Task creation failed");
            }

            setAddTaskGoal(null);
            await loadGoals();

            alert("Task added successfully!");
        } catch (err) {
            alert(err.message);
        } finally {
            setAddingTask(false);
        }
    }

    return (
        <main className="min-h-screen bg-[#09090f] p-5 text-white md:p-8">
            <div className="mx-auto max-w-7xl">

                {/* Header */}
                <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <button
                            onClick={() => router.push("/")}
                            className="mb-5 flex items-center gap-2 text-sm text-zinc-400 hover:text-white"
                        >
                            <ArrowLeft size={17} />
                            Back to Dashboard
                        </button>

                        <p className="text-sm font-semibold text-violet-400">
                            GROWTHQUEST / WORKSPACE
                        </p>

                        <h1 className="mt-2 text-3xl font-bold md:text-4xl">
                            My Goals
                        </h1>



                        <p className="mt-2 text-sm text-zinc-400">
                            Track your goals and manage your progress.
                        </p>
                    </div>

                    <button
                        onClick={() => router.push("/goals/create")}
                        className="flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold hover:bg-violet-500"
                    >
                        <Plus size={18} />
                        Create Goal
                    </button>
                </div>

                {/* Error */}
                {error && (
                    <div className="mb-5 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
                        {error}
                        <button
                            onClick={loadGoals}
                            className="ml-3 underline"
                        >
                            Retry
                        </button>
                    </div>
                )}

                {/* Loading */}
                {loading ? (
                    <div className="py-20 text-center text-zinc-400">
                        Loading your goals...
                    </div>
                ) : goals.length === 0 ? (
                    <div className="rounded-2xl border border-white/10 bg-[#171422] p-12 text-center">
                        <Target className="mx-auto mb-4 text-violet-400" size={42} />

                        <h2 className="text-xl font-bold">
                            No Goals Found
                        </h2>

                        <p className="mt-2 text-sm text-zinc-400">
                            Create your first goal to start your journey.
                        </p>

                        <button
                            onClick={() => router.push("/goals/create")}
                            className="mt-6 rounded-xl bg-violet-600 px-5 py-3 font-semibold hover:bg-violet-500"
                        >
                            Create Your First Goal
                        </button>
                    </div>
                ) : (
                    <>
                        {/* Goal count */}
                        <div className="mb-6 flex items-center gap-3 rounded-xl border border-white/10 bg-[#171422] p-4">
                            <Target className="text-violet-400" />
                            <span className="text-sm text-zinc-300">
                                Total Goals:
                                <strong className="ml-2 text-white">
                                    {goals.length}
                                </strong>
                            </span>
                        </div>


                        {/* AI MISSION PROGRESS TRACKER */}
                        <section className="mb-6 rounded-2xl border border-purple-500/20 bg-[#171422] p-5">

                            <div className="mb-5 flex items-center gap-3">
                                <div className="rounded-xl bg-purple-500/15 p-3 text-purple-300">
                                    <Sparkles size={23} />
                                </div>

                                <div>
                                    <h2 className="text-lg font-bold">
                                        AI Mission Progress
                                    </h2>
                                    <p className="text-xs text-zinc-400">
                                        Track your AI-powered learning journey
                                    </p>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">

                                <div className="rounded-xl bg-black/20 p-4">
                                    <Sparkles className="mb-2 text-purple-400" size={20} />
                                    <p className="text-2xl font-bold">{aiMissions.length}</p>
                                    <p className="text-xs text-zinc-400">Total AI Missions</p>
                                </div>

                                <div className="rounded-xl bg-black/20 p-4">
                                    <CheckCircle2 className="mb-2 text-emerald-400" size={20} />
                                    <p className="text-2xl font-bold">{completedAIMissions.length}</p>
                                    <p className="text-xs text-zinc-400">Completed</p>
                                </div>

                                <div className="rounded-xl bg-black/20 p-4">
                                    <Clock className="mb-2 text-yellow-400" size={20} />
                                    <p className="text-2xl font-bold">{pendingAIMissions.length}</p>
                                    <p className="text-xs text-zinc-400">Pending</p>
                                </div>

                                <div className="rounded-xl bg-black/20 p-4">
                                    <Trophy className="mb-2 text-amber-400" size={20} />
                                    <p className="text-2xl font-bold">{aiMissionXP}</p>
                                    <p className="text-xs text-zinc-400">AI Mission XP</p>
                                </div>

                            </div>

                            <div className="mt-5">
                                <div className="mb-2 flex justify-between text-sm">
                                    <span className="text-zinc-300">Overall AI Mission Progress</span>
                                    <span className="font-bold text-purple-300">
                                        {aiMissionProgress}%
                                    </span>
                                </div>

                                <div className="h-3 overflow-hidden rounded-full bg-white/10">
                                    <div
                                        className="h-full rounded-full bg-gradient-to-r from-purple-600 to-cyan-400 transition-all duration-500"
                                        style={{ width: `${aiMissionProgress}%` }}
                                    />
                                </div>
                            </div>

                            {aiMissions.length === 0 && (
                                <p className="mt-4 text-center text-sm text-zinc-500">
                                    No AI missions yet. Add your first mission from AI Mentor!
                                </p>
                            )}

                        </section>


                        {/* ACTIVE / COMPLETED FILTER */}
                        <div className="mb-6 grid grid-cols-2 gap-3">
                            <button
                                onClick={() => setGoalFilter("active")}
                                className={`rounded-xl border p-4 text-sm font-semibold transition ${goalFilter === "active"
                                    ? "border-violet-500 bg-violet-600 text-white"
                                    : "border-white/10 bg-[#171422] text-zinc-400 hover:border-violet-500/40"
                                    }`}
                            >
                                Active Goals ({activeGoals.length})
                            </button>

                            <button
                                onClick={() => setGoalFilter("completed")}
                                className={`rounded-xl border p-4 text-sm font-semibold transition ${goalFilter === "completed"
                                    ? "border-emerald-500 bg-emerald-600 text-white"
                                    : "border-white/10 bg-[#171422] text-zinc-400 hover:border-emerald-500/40"
                                    }`}
                            >
                                Completed Goals ({completedGoals.length})
                            </button>
                        </div>

                        {filteredGoals.length === 0 && (
                            <div className="mb-6 rounded-2xl border border-white/10 bg-[#171422] p-10 text-center">
                                <Target
                                    className="mx-auto mb-3 text-violet-400"
                                    size={38}
                                />

                                <h2 className="text-lg font-bold">
                                    {goalFilter === "active"
                                        ? "No Active Goals"
                                        : "No Completed Goals Yet"}
                                </h2>

                                <p className="mt-2 text-sm text-zinc-400">
                                    {goalFilter === "active"
                                        ? "Create a new goal to start your journey."
                                        : "Complete all tasks in a goal and it will appear here."}
                                </p>
                            </div>
                        )}


                        {/* Goals list */}
                        <div className="grid gap-5 md:grid-cols-2">
                            {filteredGoals.map((goal) => {
                                const tasks = goal.tasks || [];
                                const progress = getProgress(goal);
                                const completed = tasks.filter(
                                    (task) => task.status === "completed"
                                ).length;

                                const isExpanded = expandedGoal === goal._id;

                                return (
                                    <div
                                        key={goal._id}
                                        className="rounded-2xl border border-white/10 bg-[#171422] p-6 transition hover:border-violet-500/40"
                                    >
                                        <div className="mb-4 flex items-start justify-between gap-3">
                                            <div className="flex items-center gap-3">
                                                <div className="rounded-xl bg-violet-500/15 p-3 text-violet-300">
                                                    <Target size={22} />
                                                </div>

                                                <div>
                                                    <h2 className="text-lg font-bold">
                                                        {goal.title}
                                                    </h2>

                                                    <p className="mt-1 text-xs text-zinc-500">
                                                        {goal.priority || "Normal"} Priority
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-2">
                                                <span className="rounded-lg bg-violet-500/15 px-3 py-1 text-xs text-violet-300">
                                                    {progress}%
                                                </span>

                                                <button
                                                    onClick={() => openEditGoal(goal)}
                                                    className="rounded-lg border border-white/10 p-2 text-zinc-300 hover:border-violet-400 hover:text-violet-300"
                                                    title="Edit Goal"
                                                >
                                                    <Pencil size={16} />
                                                </button>

                                                <button
                                                    onClick={() => handleDeleteGoal(goal)}
                                                    disabled={deleting === goal._id}
                                                    className="rounded-lg border border-white/10 p-2 text-red-400 hover:border-red-400 disabled:opacity-50"
                                                    title="Delete Goal"
                                                >
                                                    {deleting === goal._id ? "..." : <Trash2 size={16} />}
                                                </button>
                                            </div>
                                        </div>

                                        <p className="mb-5 text-sm leading-6 text-zinc-400">
                                            {goal.description || "No description provided."}
                                        </p>

                                        {/* Progress */}
                                        <div className="mb-2 flex justify-between text-xs text-zinc-400">
                                            <span>Progress</span>
                                            <span>{completed}/{tasks.length} Tasks</span>
                                        </div>

                                        <div className="mb-5 h-2 overflow-hidden rounded-full bg-white/10">
                                            <div
                                                className="h-full rounded-full bg-gradient-to-r from-violet-600 to-cyan-400"
                                                style={{ width: `${progress}%` }}
                                            />
                                        </div>

                                        {/* Deadline */}
                                        <div className="mb-5 flex items-center gap-2 text-xs text-zinc-400">
                                            <CalendarDays size={15} />
                                            Deadline: {
                                                goal.deadline
                                                    ? new Date(goal.deadline).toLocaleDateString()
                                                    : "Not set"
                                            }
                                        </div>

                                        <button
                                            onClick={() => openAddTask(goal)}
                                            className="mb-3 flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 py-3 text-sm font-semibold hover:bg-violet-500"
                                        >
                                            <Plus size={17} />
                                            Add Task
                                        </button>

                                        {/* View tasks */}
                                        <button
                                            onClick={() =>
                                                setExpandedGoal(isExpanded ? null : goal._id)
                                            }
                                            className="w-full rounded-xl border border-violet-500/30 bg-violet-500/10 py-3 text-sm font-semibold text-violet-300 hover:bg-violet-500/20"
                                        >
                                            {isExpanded ? "Hide Tasks" : "View Tasks"}
                                        </button>

                                        {isExpanded && (
                                            <div className="mt-5 space-y-3">
                                                {tasks.length === 0 ? (
                                                    <p className="text-sm text-zinc-500">
                                                        No tasks added yet.
                                                    </p>
                                                ) : (
                                                    tasks.map((task) => (
                                                        <div
                                                            key={task._id}
                                                            className="flex flex-wrap items-center gap-3 rounded-xl bg-black/20 p-3"
                                                        >
                                                            {task.status === "completed" ? (
                                                                <CheckCircle2
                                                                    size={18}
                                                                    className="shrink-0 text-emerald-400"
                                                                />
                                                            ) : (
                                                                <Circle
                                                                    size={18}
                                                                    className="shrink-0 text-zinc-500"
                                                                />
                                                            )}

                                                            <span className={`min-w-0 flex-1 text-sm ${task.status === "completed"
                                                                ? "text-zinc-500 line-through"
                                                                : "text-zinc-300"
                                                                }`}>
                                                                {task.title}

                                                                <button
                                                                    type="button"
                                                                    onClick={() => openEditTask(goal, task)}
                                                                    disabled={task.status === "completed"}
                                                                    className="rounded-lg border border-white/10 p-2 text-zinc-300 hover:border-violet-400 hover:text-violet-300 disabled:opacity-40"
                                                                    title="Edit Task"
                                                                >
                                                                    <Pencil size={15} />
                                                                </button>
                                                            </span>

                                                            <span className={`text-xs ${task.status === "completed"
                                                                ? "text-emerald-400"
                                                                : "text-zinc-500"
                                                                }`}>
                                                                {task.status === "completed"
                                                                    ? "Completed"
                                                                    : "Pending"}
                                                            </span>

                                                            <button
                                                                type="button"
                                                                onClick={() => completeTask(goal, task)}
                                                                disabled={
                                                                    task.status === "completed" ||
                                                                    updatingTask === task._id ||
                                                                    updatingTask !== null
                                                                }
                                                                className="rounded-lg border border-emerald-500/30 px-3 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/10 disabled:cursor-not-allowed disabled:opacity-50"
                                                            >
                                                                {updatingTask === task._id
                                                                    ? "Saving..."
                                                                    : task.status === "completed"
                                                                        ? "Done"
                                                                        : "Mark Complete"}
                                                            </button>
                                                        </div>
                                                    ))
                                                )}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </>
                )}

                <button
                    onClick={loadGoals}
                    className="mt-8 flex items-center gap-2 text-sm text-zinc-400 hover:text-white"
                >
                    <RefreshCw size={15} />
                    Refresh Goals
                </button>
            </div>

            {/* Edit Goal Modal */}
            {editGoal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-4">
                    <form
                        onSubmit={handleUpdateGoal}
                        className="my-auto w-full max-w-lg rounded-2xl border border-white/10 bg-[#171422] p-6"
                    >
                        <div className="mb-6 flex items-center justify-between">
                            <h2 className="text-xl font-bold">Edit Goal</h2>

                            <button
                                type="button"
                                onClick={() => setEditGoal(null)}
                                className="text-zinc-400 hover:text-white"
                            >
                                <X size={22} />
                            </button>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <label className="mb-2 block text-sm text-zinc-400">
                                    Goal Title
                                </label>
                                <input
                                    required
                                    value={editForm.title}
                                    onChange={(e) =>
                                        setEditForm({ ...editForm, title: e.target.value })
                                    }
                                    className="w-full rounded-xl border border-white/10 bg-black/30 p-3 text-white outline-none focus:border-violet-500"
                                />
                            </div>

                            <div>
                                <label className="mb-2 block text-sm text-zinc-400">
                                    Description
                                </label>
                                <textarea
                                    value={editForm.description}
                                    onChange={(e) =>
                                        setEditForm({ ...editForm, description: e.target.value })
                                    }
                                    className="w-full rounded-xl border border-white/10 bg-black/30 p-3 text-white outline-none focus:border-violet-500"
                                />
                            </div>

                            <div>
                                <label className="mb-2 block text-sm text-zinc-400">
                                    Goal Type
                                </label>
                                <input
                                    value={editForm.goalType}
                                    onChange={(e) =>
                                        setEditForm({ ...editForm, goalType: e.target.value })
                                    }
                                    className="w-full rounded-xl border border-white/10 bg-black/30 p-3 text-white outline-none focus:border-violet-500"
                                />
                            </div>

                            <div>
                                <label className="mb-2 block text-sm text-zinc-400">
                                    Deadline
                                </label>
                                <input
                                    type="date"
                                    required
                                    value={editForm.deadline}
                                    onChange={(e) =>
                                        setEditForm({ ...editForm, deadline: e.target.value })
                                    }
                                    className="w-full rounded-xl border border-white/10 bg-black/30 p-3 text-white outline-none focus:border-violet-500"
                                />
                            </div>

                            <div>
                                <label className="mb-2 block text-sm text-zinc-400">
                                    Priority
                                </label>
                                <select
                                    value={editForm.priority}
                                    onChange={(e) =>
                                        setEditForm({ ...editForm, priority: e.target.value })
                                    }
                                    className="w-full rounded-xl border border-white/10 bg-[#171422] p-3 text-white outline-none focus:border-violet-500"
                                >
                                    <option value="High">High</option>
                                    <option value="Medium">Medium</option>
                                    <option value="Low">Low</option>
                                </select>
                            </div>

                            <div>
                                <label className="mb-2 block text-sm text-zinc-400">
                                    Daily Available Minutes
                                </label>
                                <input
                                    type="number"
                                    min="1"
                                    required
                                    value={editForm.dailyAvailableMinutes}
                                    onChange={(e) =>
                                        setEditForm({
                                            ...editForm,
                                            dailyAvailableMinutes: e.target.value
                                        })
                                    }
                                    className="w-full rounded-xl border border-white/10 bg-black/30 p-3 text-white outline-none focus:border-violet-500"
                                />
                            </div>
                        </div>

                        <div className="mt-6 flex gap-3">
                            <button
                                type="button"
                                onClick={() => setEditGoal(null)}
                                className="flex-1 rounded-xl border border-white/10 py-3 text-sm text-zinc-300 hover:bg-white/5"
                            >
                                Cancel
                            </button>

                            <button
                                type="submit"
                                disabled={saving}
                                className="flex-1 rounded-xl bg-violet-600 py-3 text-sm font-semibold hover:bg-violet-500 disabled:opacity-50"
                            >
                                {saving ? "Saving..." : "Save Changes"}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Add Task Modal */}
            {addTaskGoal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-4">
                    <form
                        onSubmit={handleAddTask}
                        className="my-auto w-full max-w-lg space-y-4 rounded-2xl border border-white/10 bg-[#171422] p-6"
                    >
                        <div className="flex items-center justify-between">
                            <h2 className="text-xl font-bold">Add New Task</h2>
                            <button
                                type="button"
                                onClick={() => setAddTaskGoal(null)}
                            >
                                <X size={22} />
                            </button>
                        </div>

                        <p className="text-sm text-violet-300">
                            Goal: {addTaskGoal.title}
                        </p>

                        <input
                            required
                            placeholder="Task Title"
                            value={taskForm.title}
                            onChange={(e) =>
                                setTaskForm({ ...taskForm, title: e.target.value })
                            }
                            className="w-full rounded-xl border border-white/10 bg-black/30 p-3"
                        />

                        <input
                            placeholder="Topic"
                            value={taskForm.topic}
                            onChange={(e) =>
                                setTaskForm({ ...taskForm, topic: e.target.value })
                            }
                            className="w-full rounded-xl border border-white/10 bg-black/30 p-3"
                        />

                        <textarea
                            placeholder="Description"
                            value={taskForm.description}
                            onChange={(e) =>
                                setTaskForm({ ...taskForm, description: e.target.value })
                            }
                            className="w-full rounded-xl border border-white/10 bg-black/30 p-3"
                        />

                        <input
                            type="number"
                            min="1"
                            required
                            placeholder="Estimated Minutes"
                            value={taskForm.estimatedMinutes}
                            onChange={(e) =>
                                setTaskForm({
                                    ...taskForm,
                                    estimatedMinutes: e.target.value
                                })
                            }
                            className="w-full rounded-xl border border-white/10 bg-black/30 p-3"
                        />

                        <input
                            type="date"
                            required
                            value={taskForm.deadline}
                            onChange={(e) =>
                                setTaskForm({ ...taskForm, deadline: e.target.value })
                            }
                            className="w-full rounded-xl border border-white/10 bg-black/30 p-3"
                        />

                        <select
                            value={taskForm.priority}
                            onChange={(e) =>
                                setTaskForm({ ...taskForm, priority: e.target.value })
                            }
                            className="w-full rounded-xl border border-white/10 bg-[#171422] p-3"
                        >
                            <option value="High">High</option>
                            <option value="Medium">Medium</option>
                            <option value="Low">Low</option>
                        </select>

                        <div className="flex gap-3">
                            <button
                                type="button"
                                onClick={() => setAddTaskGoal(null)}
                                className="flex-1 rounded-xl border border-white/10 py-3"
                            >
                                Cancel
                            </button>

                            <button
                                type="submit"
                                disabled={addingTask}
                                className="flex-1 rounded-xl bg-violet-600 py-3 font-semibold disabled:opacity-50"
                            >
                                {addingTask ? "Adding..." : "Add Task"}
                            </button>
                        </div>
                    </form>
                </div>
            )}


            {/* EDIT TASK MODAL */}
            {editTaskData && (
                <div className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-black/80 p-4">
                    <form
                        onSubmit={handleUpdateTask}
                        className="my-auto w-full max-w-lg space-y-4 rounded-2xl border border-white/10 bg-[#171422] p-6"
                    >
                        <div className="flex items-center justify-between">
                            <h2 className="text-xl font-bold">Edit Task</h2>
                            <button
                                type="button"
                                onClick={() => setEditTaskData(null)}
                                className="text-zinc-400 hover:text-white"
                            >
                                <X size={22} />
                            </button>
                        </div>

                        <input
                            required
                            value={editTaskForm.title || ""}
                            onChange={(e) => setEditTaskForm({
                                ...editTaskForm,
                                title: e.target.value
                            })}
                            placeholder="Task Title"
                            className="w-full rounded-xl border border-white/10 bg-black/30 p-3 text-white"
                        />

                        <input
                            value={editTaskForm.topic || ""}
                            onChange={(e) => setEditTaskForm({
                                ...editTaskForm,
                                topic: e.target.value
                            })}
                            placeholder="Topic"
                            className="w-full rounded-xl border border-white/10 bg-black/30 p-3 text-white"
                        />

                        <textarea
                            value={editTaskForm.description || ""}
                            onChange={(e) => setEditTaskForm({
                                ...editTaskForm,
                                description: e.target.value
                            })}
                            placeholder="Description"
                            className="w-full rounded-xl border border-white/10 bg-black/30 p-3 text-white"
                        />

                        <label className="block text-sm text-zinc-400">
                            Schedule Type
                        </label>

                        <select
                            value={editTaskForm.scheduleType}
                            onChange={(e) => setEditTaskForm({
                                ...editTaskForm,
                                scheduleType: e.target.value
                            })}
                            className="w-full rounded-xl border border-white/10 bg-[#171422] p-3 text-white"
                        >
                            <option value="fixed">Fixed</option>
                            <option value="flexible">Flexible</option>
                        </select>

                        {editTaskForm.scheduleType === "fixed" ? (
                            <>
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="text-sm text-zinc-400">
                                            Start Time
                                        </label>
                                        <input
                                            type="time"
                                            required
                                            value={editTaskForm.fixedStartTime}
                                            onChange={(e) => setEditTaskForm({
                                                ...editTaskForm,
                                                fixedStartTime: e.target.value
                                            })}
                                            className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 p-3 text-white"
                                        />
                                    </div>

                                    <div>
                                        <label className="text-sm text-zinc-400">
                                            End Time
                                        </label>
                                        <input
                                            type="time"
                                            required
                                            value={editTaskForm.fixedEndTime}
                                            onChange={(e) => setEditTaskForm({
                                                ...editTaskForm,
                                                fixedEndTime: e.target.value
                                            })}
                                            className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 p-3 text-white"
                                        />
                                    </div>
                                </div>

                                <p className="text-sm text-zinc-400">
                                    Repeat Days
                                </p>

                                <div className="grid grid-cols-2 gap-2">
                                    {[
                                        "Monday", "Tuesday", "Wednesday",
                                        "Thursday", "Friday", "Saturday", "Sunday"
                                    ].map((day) => (
                                        <label
                                            key={day}
                                            className="flex items-center gap-2 rounded-lg bg-black/20 p-2 text-sm text-zinc-300"
                                        >
                                            <input
                                                type="checkbox"
                                                checked={(editTaskForm.repeatDays || []).includes(day)}
                                                onChange={(e) => {
                                                    const current = editTaskForm.repeatDays || [];

                                                    setEditTaskForm({
                                                        ...editTaskForm,
                                                        repeatDays: e.target.checked
                                                            ? [...current, day]
                                                            : current.filter(d => d !== day)
                                                    });
                                                }}
                                            />
                                            {day}
                                        </label>
                                    ))}
                                </div>
                            </>
                        ) : (
                            <div>
                                <label className="text-sm text-zinc-400">
                                    Estimated Minutes
                                </label>
                                <input
                                    type="number"
                                    min="1"
                                    required
                                    value={editTaskForm.estimatedMinutes}
                                    onChange={(e) => setEditTaskForm({
                                        ...editTaskForm,
                                        estimatedMinutes: e.target.value
                                    })}
                                    className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 p-3 text-white"
                                />
                            </div>
                        )}

                        <div>
                            <label className="text-sm text-zinc-400">
                                Deadline
                            </label>
                            <input
                                type="date"
                                required
                                value={editTaskForm.deadline || ""}
                                onChange={(e) => setEditTaskForm({
                                    ...editTaskForm,
                                    deadline: e.target.value
                                })}
                                className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 p-3 text-white"
                            />
                        </div>

                        <select
                            value={editTaskForm.priority}
                            onChange={(e) => setEditTaskForm({
                                ...editTaskForm,
                                priority: e.target.value
                            })}
                            className="w-full rounded-xl border border-white/10 bg-[#171422] p-3 text-white"
                        >
                            <option value="High">High</option>
                            <option value="Medium">Medium</option>
                            <option value="Low">Low</option>
                        </select>

                        <div className="flex gap-3">
                            <button
                                type="button"
                                onClick={() => setEditTaskData(null)}
                                className="flex-1 rounded-xl border border-white/10 py-3 text-zinc-300"
                            >
                                Cancel
                            </button>

                            <button
                                type="submit"
                                disabled={savingTask}
                                className="flex-1 rounded-xl bg-violet-600 py-3 font-semibold hover:bg-violet-500 disabled:opacity-50"
                            >
                                {savingTask ? "Saving..." : "Save Task"}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* ACHIEVEMENT UNLOCK POPUP */}
            {achievementPopup.length > 0 && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
                    <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-purple-500/30 bg-[#171422] p-7 text-center shadow-2xl">

                        <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-yellow-500/15">
                            <Trophy size={42} className="text-yellow-400" />
                        </div>

                        <p className="mb-2 text-sm font-bold uppercase tracking-widest text-purple-400">
                            Achievement Unlocked!
                        </p>

                        <h2 className="mb-6 text-3xl font-bold text-white">
                            Congratulations!
                        </h2>

                        <div className="space-y-4">
                            {achievementPopup.map((item) => (
                                <div
                                    key={item.achievementId}
                                    className="rounded-2xl border border-purple-500/20 bg-black/30 p-5"
                                >
                                    <div className="mb-3 text-5xl">
                                        {item.icon || "🏆"}
                                    </div>

                                    <h3 className="text-xl font-bold text-white">
                                        {item.title}
                                    </h3>

                                    <p className="mt-2 text-sm text-zinc-400">
                                        {item.description}
                                    </p>

                                    <p className="mt-4 font-bold text-purple-300">
                                        +{item.xpReward} XP Reward
                                    </p>
                                </div>
                            ))}
                        </div>

                        <button
                            onClick={() => setAchievementPopup([])}
                            className="mt-7 w-full rounded-xl bg-purple-600 py-3 font-bold text-white hover:bg-purple-500"
                        >
                            Awesome! Continue
                        </button>
                    </div>
                </div>
            )}


            {/* CONFETTI CELEBRATION - ONLY WHEN NEW ACHIEVEMENT UNLOCKS */}
            {achievementPopup.length > 0 && (
                <div className="pointer-events-none absolute inset-0 overflow-hidden">
                    {Array.from({ length: 24 }).map((_, i) => (
                        <span
                            key={i}
                            className="confetti-piece"
                            style={{
                                left: `${(i * 37) % 100}%`,
                                animationDelay: `${(i % 8) * 0.25}s`,
                                backgroundColor: [
                                    "#a855f7",
                                    "#facc15",
                                    "#22d3ee",
                                    "#34d399",
                                    "#f472b6"
                                ][i % 5]
                            }}
                        />
                    ))}

                    <style jsx>{`
            .confetti-piece {
                position: absolute;
                top: -15px;
                width: 8px;
                height: 13px;
                border-radius: 2px;
                opacity: 0;
                animation: confetti-fall 3s ease-in infinite;
            }

            @keyframes confetti-fall {
                0% {
                    transform: translateY(-20px) rotate(0deg);
                    opacity: 1;
                }
                100% {
                    transform: translateY(650px) rotate(720deg);
                    opacity: 0;
                }
            }
        `}</style>
                </div>
            )}


        </main>
    );
}