"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
    ArrowLeft, Target, Sparkles, CalendarDays,
    Clock, Flag, Loader2, ListTodo, Plus, Trash2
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

export default function CreateGoalPage() {
    const router = useRouter();

    const [today, setToday] = useState("");

    useEffect(() => {
        const date = new Date();

        const formattedDate = [
            date.getFullYear(),
            String(date.getMonth() + 1).padStart(2, "0"),
            String(date.getDate()).padStart(2, "0")
        ].join("-");

        setToday(formattedDate);
    }, []);

    const [form, setForm] = useState({
        title: "",
        description: "",
        goalType: "Learning",
        deadline: "",
        priority: "Medium",
        dailyAvailableMinutes: 60
    });

    const [tasks, setTasks] = useState([
        {
            title: "",
            estimatedMinutes: 30,
            scheduleType: "flexible",
            repeatDays: [],
            fixedStartTime: "06:00",
            fixedEndTime: "07:00"
        }
    ]);

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    function handleChange(e) {
        const { name, value } = e.target;

        setForm((prev) => ({
            ...prev,
            [name]: name === "dailyAvailableMinutes"
                ? Number(value)
                : value
        }));
    }

    function handleTaskChange(index, field, value) {
        setTasks((prev) =>
            prev.map((task, i) =>
                i === index
                    ? {
                        ...task,
                        [field]: field === "estimatedMinutes"
                            ? Number(value)
                            : value
                    }
                    : task
            )
        );
    }
    function toggleRepeatDay(index, day) {
        setTasks((prev) =>
            prev.map((task, i) => {
                if (i !== index) return task;

                const selected = task.repeatDays.includes(day);

                return {
                    ...task,
                    repeatDays: selected
                        ? task.repeatDays.filter((d) => d !== day)
                        : [...task.repeatDays, day]
                };
            })
        );
    }

    function addTask() {
        setTasks((prev) => [
            ...prev,
            {
                title: "",
                estimatedMinutes: 30,
                scheduleType: "flexible",
                repeatDays: [],
                fixedStartTime: "06:00",
                fixedEndTime: "07:00"
            }
        ]);
    }

    function removeTask(index) {
        if (tasks.length === 1) {
            setError("At least one task is required.");
            return;
        }

        setTasks((prev) => prev.filter((_, i) => i !== index));
        setError("");
    }

    async function handleSubmit(e) {
        e.preventDefault();
        setError("");

        const token = localStorage.getItem("gq_token");

        if (!token) {
            router.push("/login");
            return;
        }

        if (!form.title.trim()) {
            setError("Please enter a goal title.");
            return;
        }

        if (!form.deadline) {
            setError("Please select a target deadline.");
            return;
        }

        if (form.deadline < today) {
            setError("Please select today or a future deadline.");
            return;
        }

        if (tasks.length === 0 || tasks.some(task => !task.title.trim())) {
            setError("Please enter a title for every task.");
            return;
        }

        if (tasks.some(task =>
            !Number.isFinite(task.estimatedMinutes) ||
            task.estimatedMinutes < 1 ||
            task.estimatedMinutes > 720
        )) {
            setError("Each task must have an estimated time between 1 and 720 minutes.");
            return;
        }

        setLoading(true);

        try {
            const payload = {
                ...form,
                tasks: tasks.map((task) => ({
                    title: task.title.trim(),
                    estimatedMinutes: task.estimatedMinutes,
                    deadline: form.deadline,

                    scheduleType: task.scheduleType || "flexible",

                    repeatDays: task.scheduleType === "fixed"
                        ? task.repeatDays
                        : [],

                    fixedStartTime: task.scheduleType === "fixed"
                        ? task.fixedStartTime
                        : null,

                    fixedEndTime: task.scheduleType === "fixed"
                        ? task.fixedEndTime
                        : null
                }))
            };

            const response = await fetch(`${API}/goals/create`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify(payload)
            });

            const data = await response.json();

            if (!response.ok || data.success === false) {
                throw new Error(data.message || "Could not create goal.");
            }

            router.push("/goals");
            router.refresh();

        } catch (err) {
            setError(err.message || "Something went wrong.");
        } finally {
            setLoading(false);
        }
    }

    return (
        <main className="min-h-screen bg-[#09090f] px-5 py-8 text-white md:px-10">
            <div className="mx-auto max-w-3xl">

                <button
                    onClick={() => router.push("/goals")}
                    className="mb-7 flex items-center gap-2 text-sm text-zinc-400 hover:text-white"
                >
                    <ArrowLeft size={18} />
                    Back to My Goals
                </button>

                <div className="mb-8">
                    <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-violet-300">
                        <Sparkles size={17} />
                        YOUR PERSONAL GROWTH JOURNEY
                    </div>

                    <h1 className="text-3xl font-bold md:text-4xl">
                        Create a New Goal
                    </h1>

                    <p className="mt-3 text-sm leading-6 text-zinc-400">
                        Define what you want to achieve. Break your big dream
                        into small steps and start growing every day.
                    </p>
                </div>

                <div className="rounded-3xl border border-white/10 bg-[#15141f] p-6 shadow-2xl md:p-8">

                    <div className="mb-7 flex items-center gap-3">
                        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
                            <Target size={24} />
                        </div>

                        <div>
                            <h2 className="font-bold">Goal Details</h2>
                            <p className="text-xs text-zinc-500">
                                Fill in your goal information
                            </p>
                        </div>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-6">

                        <div>
                            <label className="mb-2 block text-sm font-medium text-zinc-300">
                                Goal Title *
                            </label>

                            <input
                                type="text"
                                name="title"
                                required
                                minLength={3}
                                maxLength={100}
                                value={form.title}
                                onChange={handleChange}
                                placeholder="e.g. Become a Full Stack Developer"
                                className="w-full rounded-xl border border-white/10 bg-[#09090f] px-4 py-3 text-sm outline-none transition focus:border-violet-500"
                            />
                        </div>

                        <div>
                            <label className="mb-2 block text-sm font-medium text-zinc-300">
                                Description
                            </label>

                            <textarea
                                name="description"
                                rows={4}
                                maxLength={1000}
                                value={form.description}
                                onChange={handleChange}
                                placeholder="Describe what you want to achieve..."
                                className="w-full resize-none rounded-xl border border-white/10 bg-[#09090f] px-4 py-3 text-sm outline-none transition focus:border-violet-500"
                            />
                        </div>

                        <div className="grid gap-5 sm:grid-cols-2">
                            <div>
                                <label className="mb-2 flex items-center gap-2 text-sm font-medium text-zinc-300">
                                    <Target size={15} className="text-violet-300" />
                                    Goal Category
                                </label>

                                <select
                                    name="goalType"
                                    value={form.goalType}
                                    onChange={handleChange}
                                    className="w-full rounded-xl border border-white/10 bg-[#09090f] px-4 py-3 text-sm outline-none focus:border-violet-500"
                                >
                                    <option value="Learning">Learning</option>
                                    <option value="Career">Career</option>
                                    <option value="Fitness">Fitness</option>
                                    <option value="Personal Growth">Personal Growth</option>
                                    <option value="Productivity">Productivity</option>
                                    <option value="Other">Other</option>
                                </select>
                            </div>

                            <div>
                                <label className="mb-2 flex items-center gap-2 text-sm font-medium text-zinc-300">
                                    <Flag size={15} className="text-violet-300" />
                                    Priority
                                </label>

                                <select
                                    name="priority"
                                    value={form.priority}
                                    onChange={handleChange}
                                    className="w-full rounded-xl border border-white/10 bg-[#09090f] px-4 py-3 text-sm outline-none focus:border-violet-500"
                                >
                                    <option value="Low">Low</option>
                                    <option value="Medium">Medium</option>
                                    <option value="High">High</option>
                                </select>
                            </div>
                        </div>

                        <div className="grid gap-5 sm:grid-cols-2">
                            <div>
                                <label className="mb-2 flex items-center gap-2 text-sm font-medium text-zinc-300">
                                    <CalendarDays size={15} className="text-violet-300" />
                                    Target Deadline *
                                </label>

                                <input
                                    type="date"
                                    name="deadline"
                                    required
                                    value={form.deadline}
                                    onChange={handleChange}
                                    min={today || undefined}
                                    className="w-full rounded-xl border border-white/10 bg-[#09090f] px-4 py-3 text-sm outline-none focus:border-violet-500"
                                />
                            </div>

                            <div>
                                <label className="mb-2 flex items-center gap-2 text-sm font-medium text-zinc-300">
                                    <Clock size={15} className="text-violet-300" />
                                    Daily Available Minutes
                                </label>

                                <input
                                    type="number"
                                    name="dailyAvailableMinutes"
                                    min="15"
                                    max="720"
                                    required
                                    value={form.dailyAvailableMinutes}
                                    onChange={handleChange}
                                    className="w-full rounded-xl border border-white/10 bg-[#09090f] px-4 py-3 text-sm outline-none focus:border-violet-500"
                                />
                            </div>
                        </div>

                        <div className="border-t border-white/10 pt-6">

                            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                                <div className="flex items-center gap-3">
                                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
                                        <ListTodo size={21} />
                                    </div>

                                    <div>
                                        <h2 className="font-bold">Your Tasks *</h2>
                                        <p className="text-xs text-zinc-500">
                                            Add multiple tasks to your goal
                                        </p>
                                    </div>
                                </div>

                                <span className="rounded-full bg-violet-500/15 px-3 py-1 text-xs font-semibold text-violet-300">
                                    {tasks.length} Tasks
                                </span>
                            </div>

                            <div className="space-y-4">
                                {tasks.map((task, index) => (
                                    <div
                                        key={index}
                                        className="rounded-xl border border-white/10 bg-[#09090f] p-4"
                                    >
                                        <div className="mb-4 flex items-center justify-between">
                                            <span className="text-sm font-semibold text-violet-300">
                                                Task {index + 1}
                                            </span>

                                            <button
                                                type="button"
                                                onClick={() => removeTask(index)}
                                                className="flex items-center gap-1 rounded-lg px-3 py-2 text-xs text-red-400 transition hover:bg-red-500/10"
                                            >
                                                <Trash2 size={15} />
                                                Remove
                                            </button>
                                        </div>

                                        <div className="space-y-4">
                                            <div>
                                                <label className="mb-2 block text-sm text-zinc-300">
                                                    Scheduling Type
                                                </label>

                                                <select
                                                    value={task.scheduleType}
                                                    onChange={(e) =>
                                                        handleTaskChange(
                                                            index,
                                                            "scheduleType",
                                                            e.target.value
                                                        )
                                                    }
                                                    className="w-full rounded-xl border border-white/10 bg-[#15141f] px-4 py-3 text-sm outline-none focus:border-violet-500"
                                                >
                                                    <option value="flexible">Flexible Task</option>
                                                    <option value="fixed">Fixed Task</option>
                                                </select>
                                            </div>

                                            {task.scheduleType === "fixed" && (
                                                <div className="space-y-4 rounded-xl border border-violet-500/30 bg-violet-500/5 p-4">
                                                    <p className="text-sm font-semibold text-violet-300">
                                                        Fixed Task Schedule
                                                    </p>

                                                    <div>
                                                        <label className="mb-2 block text-sm text-zinc-300">
                                                            Repeat Days
                                                        </label>

                                                        <div className="flex flex-wrap gap-2">
                                                            {DAYS.map((day) => {
                                                                const selected = task.repeatDays.includes(day);

                                                                return (
                                                                    <button
                                                                        key={day}
                                                                        type="button"
                                                                        onClick={() => toggleRepeatDay(index, day)}
                                                                        className={`rounded-lg border px-3 py-2 text-xs ${selected
                                                                            ? "border-violet-500 bg-violet-500/20 text-violet-300"
                                                                            : "border-white/10 bg-[#15141f] text-zinc-400"
                                                                            }`}
                                                                    >
                                                                        {day.slice(0, 3)}
                                                                    </button>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>

                                                    <div className="grid grid-cols-2 gap-4">
                                                        <div>
                                                            <label className="mb-2 block text-sm text-zinc-300">
                                                                Start Time
                                                            </label>

                                                            <input
                                                                type="time"
                                                                value={task.fixedStartTime}
                                                                onChange={(e) =>
                                                                    handleTaskChange(
                                                                        index,
                                                                        "fixedStartTime",
                                                                        e.target.value
                                                                    )
                                                                }
                                                                className="w-full rounded-xl border border-white/10 bg-[#15141f] px-3 py-3 text-sm"
                                                            />
                                                        </div>

                                                        <div>
                                                            <label className="mb-2 block text-sm text-zinc-300">
                                                                End Time
                                                            </label>

                                                            <input
                                                                type="time"
                                                                value={task.fixedEndTime}
                                                                onChange={(e) =>
                                                                    handleTaskChange(
                                                                        index,
                                                                        "fixedEndTime",
                                                                        e.target.value
                                                                    )
                                                                }
                                                                className="w-full rounded-xl border border-white/10 bg-[#15141f] px-3 py-3 text-sm"
                                                            />
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                            <div>
                                                <label className="mb-2 block text-sm text-zinc-300">
                                                    Task Title *
                                                </label>

                                                <input
                                                    type="text"
                                                    required
                                                    minLength={2}
                                                    maxLength={150}
                                                    value={task.title}
                                                    onChange={(e) =>
                                                        handleTaskChange(index, "title", e.target.value)

                                                    }
                                                    placeholder="e.g. Learn HTML and CSS basics"
                                                    className="w-full rounded-xl border border-white/10 bg-[#15141f] px-4 py-3 text-sm outline-none focus:border-violet-500"
                                                />
                                            </div>

                                            <div>
                                                <label className="mb-2 block text-sm text-zinc-300">
                                                    Estimated Time (Minutes)
                                                </label>

                                                <input
                                                    type="number"
                                                    min="1"
                                                    max="720"
                                                    required
                                                    value={task.estimatedMinutes}
                                                    onChange={(e) =>
                                                        handleTaskChange(index, "estimatedMinutes", e.target.value)
                                                    }
                                                    className="w-full rounded-xl border border-white/10 bg-[#15141f] px-4 py-3 text-sm outline-none focus:border-violet-500"
                                                />
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <button
                                type="button"
                                onClick={addTask}
                                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-violet-500/50 bg-violet-500/5 px-4 py-3 text-sm font-semibold text-violet-300 transition hover:bg-violet-500/10"
                            >
                                <Plus size={18} />
                                Add Another Task
                            </button>
                        </div>

                        {error && (
                            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
                                {error}
                            </div>
                        )}

                        <div className="rounded-xl border border-violet-500/20 bg-violet-500/5 p-4">
                            <div className="flex items-center gap-2 text-sm font-semibold text-violet-300">
                                <Sparkles size={17} />
                                Your Growth Journey
                            </div>

                            <p className="mt-2 text-xs leading-5 text-zinc-400">
                                Your goal and all its tasks will be saved to your account.
                                You can manage them from the My Goals page.
                            </p>
                        </div>

                        <div className="flex flex-col gap-3 pt-2 sm:flex-row">
                            <button
                                type="button"
                                onClick={() => router.push("/goals")}
                                className="flex-1 rounded-xl border border-white/10 px-5 py-3 text-sm font-semibold text-zinc-300 transition hover:bg-white/5"
                            >
                                Cancel
                            </button>

                            <button
                                type="submit"
                                disabled={loading}
                                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {loading ? (
                                    <>
                                        <Loader2 size={17} className="animate-spin" />
                                        Creating Goal...
                                    </>
                                ) : (
                                    <>
                                        <Target size={17} />
                                        Create My Goal
                                    </>
                                )}
                            </button>
                        </div>

                    </form>
                </div>

                <p className="mt-6 text-center text-xs text-zinc-600">
                    GrowthQuest · Every big achievement starts with one goal.
                </p>
            </div>
        </main>
    );
}