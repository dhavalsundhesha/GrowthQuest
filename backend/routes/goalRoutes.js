
import express from "express";
import mongoose from "mongoose";
import Goal from "../models/Goal.js";
import User from "../models/User.js";
import protect from "../middleware/authMiddleware.js";
import Achievement from "../models/Achievement.js";


const router = express.Router();

router.use(protect);

const validId = (id) => mongoose.Types.ObjectId.isValid(id);


// CREATE GOAL
router.post("/create", async (req, res) => {
    console.log("CONTENT TYPE:", req.headers["content-type"]);
    console.log("REQUEST BODY:", req.body);
    try {
        const {
            title,
            description,
            goalType,
            deadline,
            priority,
            dailyAvailableMinutes,
            tasks
        } = req.body;

        if (!title || !deadline || !Array.isArray(tasks) || !tasks.length) {
            return res.status(400).json({
                success: false,
                message: "Title, deadline and at least one task are required."
            });
        }

        const parsedDeadline = new Date(deadline);

        if (Number.isNaN(parsedDeadline.getTime())) {
            return res.status(400).json({
                success: false,
                message: "Invalid deadline"
            });
        }


        const validWeekdays = [
            "Monday",
            "Tuesday",
            "Wednesday",
            "Thursday",
            "Friday",
            "Saturday",
            "Sunday"
        ];

        for (const task of tasks) {
            if (!task.title || !task.title.trim()) {
                return res.status(400).json({
                    success: false,
                    message: "Every task must have a title."
                });
            }

            if (task.scheduleType === "fixed") {
                const { fixedStartTime, fixedEndTime, repeatDays } = task;

                const timePattern = /^([01]\d|2[0-3]):([0-5]\d)$/;

                if (
                    !timePattern.test(fixedStartTime || "") ||
                    !timePattern.test(fixedEndTime || "")
                ) {
                    return res.status(400).json({
                        success: false,
                        message: "Fixed task requires valid start and end times."
                    });
                }

                const startMinutes =
                    Number(fixedStartTime.slice(0, 2)) * 60 +
                    Number(fixedStartTime.slice(3, 5));

                const endMinutes =
                    Number(fixedEndTime.slice(0, 2)) * 60 +
                    Number(fixedEndTime.slice(3, 5));

                if (endMinutes <= startMinutes) {
                    return res.status(400).json({
                        success: false,
                        message: "Fixed end time must be after start time."
                    });
                }

                if (
                    !Array.isArray(repeatDays) ||
                    repeatDays.length === 0 ||
                    !repeatDays.every(day => validWeekdays.includes(day)) ||
                    new Set(repeatDays).size !== repeatDays.length
                ) {
                    return res.status(400).json({
                        success: false,
                        message: "Select valid repeat days for fixed task."
                    });
                }

            } else {
                const minutes = Number(task.estimatedMinutes);

                if (!Number.isFinite(minutes) || minutes < 1) {
                    return res.status(400).json({
                        success: false,
                        message: "Every flexible task must have valid estimated minutes."
                    });
                }
            }
        }


        const goal = await Goal.create({
            userId: req.user.userId,
            title: title.trim(),
            description: description || "",
            goalType,
            deadline: parsedDeadline,
            priority: priority || "Medium",
            dailyAvailableMinutes: Number(dailyAvailableMinutes) || 120,

            tasks: tasks.map(task => ({
                ...task,
                estimatedMinutes: task.scheduleType === "fixed"
                    ? (
                        Number(task.fixedEndTime.slice(0, 2)) * 60 +
                        Number(task.fixedEndTime.slice(3, 5)) -
                        (
                            Number(task.fixedStartTime.slice(0, 2)) * 60 +
                            Number(task.fixedStartTime.slice(3, 5))
                        )
                    )
                    : Number(task.estimatedMinutes),

                deadline: task.deadline || parsedDeadline,

                priority: task.priority || priority || "Medium",

                scheduleType: task.scheduleType === "fixed"
                    ? "fixed"
                    : "flexible",

                repeatDays: task.scheduleType === "fixed"
                    ? (task.repeatDays || [])
                    : [],

                fixedStartTime: task.scheduleType === "fixed"
                    ? task.fixedStartTime
                    : null,

                fixedEndTime: task.scheduleType === "fixed"
                    ? task.fixedEndTime
                    : null,

                status: "pending",
                source: "manual"
            }))
        });

        res.status(201).json({
            success: true,
            message: "Goal created successfully",
            goal
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


// GET ALL MY GOALS (ACTIVE + COMPLETED)
router.get("/all", async (req, res) => {
    try {
        const goals = await Goal.find({
            userId: req.user.userId
        }).sort({ createdAt: -1 });

        res.json({
            success: true,
            count: goals.length,
            goals,
            activeGoals: goals.filter(
                goal => goal.status === "active"
            ).length,
            completedGoals: goals.filter(
                goal => goal.status === "completed"
            ).length
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


// RECALCULATE GOAL PROGRESS (NO XP AWARD)
router.patch("/:goalId/recalculate-progress", async (req, res) => {
    try {
        const { goalId } = req.params;

        if (!validId(goalId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Goal ID"
            });
        }

        const goal = await Goal.findOne({
            _id: goalId,
            userId: req.user.userId
        });

        if (!goal) {
            return res.status(404).json({
                success: false,
                message: "Goal not found"
            });
        }

        let totalProgressUnits = 0;
        let completedProgressUnits = 0;

        for (const item of goal.tasks) {
            if (item.scheduleType === "fixed") {
                const startDate = new Date(item.createdAt || goal.createdAt);
                const deadlineDate = new Date(item.deadline || goal.deadline);

                const start = new Date(Date.UTC(
                    startDate.getUTCFullYear(),
                    startDate.getUTCMonth(),
                    startDate.getUTCDate()
                ));

                const end = new Date(Date.UTC(
                    deadlineDate.getUTCFullYear(),
                    deadlineDate.getUTCMonth(),
                    deadlineDate.getUTCDate()
                ));

                let expected = 0;

                while (start <= end) {
                    const weekday = start.toLocaleDateString("en-US", {
                        weekday: "long",
                        timeZone: "UTC"
                    });

                    if (item.repeatDays.includes(weekday)) {
                        expected++;
                    }

                    start.setUTCDate(start.getUTCDate() + 1);
                }

                totalProgressUnits += expected;
                completedProgressUnits += Math.min(
                    item.completedOccurrences?.length || 0,
                    expected
                );
            } else {
                totalProgressUnits++;

                if (item.status === "completed") {
                    completedProgressUnits++;
                }
            }
        }

        goal.progress = totalProgressUnits
            ? Math.round(
                (completedProgressUnits / totalProgressUnits) * 100
            )
            : 0;

        goal.status = goal.progress === 100
            ? "completed"
            : "active";

        await goal.save();

        res.json({
            success: true,
            message: "Goal progress recalculated successfully.",
            progress: goal.progress,
            status: goal.status
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});



// COMPLETE TASK, AWARD XP AND UNLOCK ACHIEVEMENTS
router.patch("/:goalId/tasks/:taskId/complete", async (req, res) => {
    try {
        const { goalId, taskId } = req.params;
        const userId = req.user.userId;

        if (!validId(goalId) || !validId(taskId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid goal or task ID"
            });
        }

        // FIND GOAL AND TASK
        const goal = await Goal.findOne({
            _id: goalId,
            userId
        });

        if (!goal) {
            return res.status(404).json({
                success: false,
                message: "Goal not found"
            });
        }

        const task = goal.tasks.id(taskId);

        if (!task) {
            return res.status(404).json({
                success: false,
                message: "Task not found"
            });
        }

        // FIXED RECURRING TASK
        if (task.scheduleType === "fixed") {
            const today = new Intl.DateTimeFormat("en-CA", {
                timeZone: "Asia/Kolkata",
                year: "numeric",
                month: "2-digit",
                day: "2-digit"
            }).format(new Date());

            const occurrenceDate = req.body?.date || today;

            if (!/^\d{4}-\d{2}-\d{2}$/.test(occurrenceDate)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid occurrence date."
                });
            }

            const parsedDate = new Date(`${occurrenceDate}T00:00:00.000Z`);

            if (
                Number.isNaN(parsedDate.getTime()) ||
                parsedDate.toISOString().slice(0, 10) !== occurrenceDate
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid occurrence date."
                });
            }

            const weekday = parsedDate.toLocaleDateString("en-US", {
                weekday: "long",
                timeZone: "UTC"
            });

            if (!task.repeatDays.includes(weekday)) {
                return res.status(400).json({
                    success: false,
                    message: "This task is not scheduled for this day."
                });
            }

            if (task.completedOccurrences.includes(occurrenceDate)) {
                return res.status(409).json({
                    success: false,
                    alreadyCompleted: true,
                    message: "This occurrence is already completed."
                });
            }

            task.completedOccurrences.push(occurrenceDate);
        } else {
            // NORMAL FLEXIBLE TASK
            if (task.status === "completed") {
                return res.status(409).json({
                    success: false,
                    alreadyCompleted: true,
                    message: "Task is already completed."
                });
            }

            task.status = "completed";
            task.completedAt = new Date();


        }


        // CALCULATE GOAL PROGRESS FOR FIXED + FLEXIBLE TASKS
        let totalProgressUnits = 0;
        let completedProgressUnits = 0;

        for (const item of goal.tasks) {
            if (item.scheduleType === "fixed") {
                const startDate = new Date(item.createdAt || goal.createdAt);
                const deadlineDate = new Date(item.deadline || goal.deadline);

                const start = new Date(Date.UTC(
                    startDate.getUTCFullYear(),
                    startDate.getUTCMonth(),
                    startDate.getUTCDate()
                ));

                const end = new Date(Date.UTC(
                    deadlineDate.getUTCFullYear(),
                    deadlineDate.getUTCMonth(),
                    deadlineDate.getUTCDate()
                ));

                let expectedOccurrences = 0;

                while (start <= end) {
                    const weekday = start.toLocaleDateString("en-US", {
                        weekday: "long",
                        timeZone: "UTC"
                    });

                    if (item.repeatDays.includes(weekday)) {
                        expectedOccurrences++;
                    }

                    start.setUTCDate(start.getUTCDate() + 1);
                }

                totalProgressUnits += expectedOccurrences;
                completedProgressUnits += Math.min(
                    item.completedOccurrences?.length || 0,
                    expectedOccurrences
                );
            } else {
                totalProgressUnits += 1;

                if (item.status === "completed") {
                    completedProgressUnits += 1;
                }
            }
        }

        goal.progress = totalProgressUnits
            ? Math.round(
                (completedProgressUnits / totalProgressUnits) * 100
            )
            : 0;

        goal.status = goal.progress === 100
            ? "completed"
            : "active";


        await goal.save();

        // Award 10 XP once
        const XP_PER_TASK = 10;

        const user = await User.findByIdAndUpdate(
            userId,
            { $inc: { totalXP: XP_PER_TASK } },
            { new: true }
        );

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        user.currentLevel = Math.min(
            5,
            Math.floor(user.totalXP / 100) + 1
        );

        await user.save();

        // Count all completed tasks belonging to this user
        const allGoals = await Goal.find({ userId }).select("tasks");

        const completedCount = allGoals.reduce(
            (total, item) =>
                total + item.tasks.reduce(
                    (taskTotal, task) =>
                        taskTotal +
                        (task.status === "completed" ? 1 : 0) +
                        (task.completedOccurrences?.length || 0),
                    0
                ),
            0
        );

        // Achievement conditions
        const achievementDefinitions = [
            {
                achievementId: "first_mission",
                title: "First Mission",
                description: "Complete your first learning mission.",
                icon: "🎯",
                category: "Learning",
                xpReward: 10,
                eligible: completedCount >= 1
            },
            {
                achievementId: "missions_10",
                title: "Mission Explorer",
                description: "Complete 10 learning missions.",
                icon: "🚀",
                category: "Learning",
                xpReward: 25,
                eligible: completedCount >= 10
            },
            {
                achievementId: "xp_100",
                title: "Century Club",
                description: "Earn 100 total XP.",
                icon: "💯",
                category: "XP",
                xpReward: 20,
                eligible: user.totalXP >= 100
            },
            {
                achievementId: "xp_500",
                title: "XP Master",
                description: "Earn 500 total XP.",
                icon: "🏆",
                category: "XP",
                xpReward: 50,
                eligible: user.totalXP >= 500
            }
        ];

        const newlyUnlocked = [];

        for (const item of achievementDefinitions) {
            if (!item.eligible) continue;

            const { eligible, ...achievementData } = item;

            // Create only if this achievement does not already exist
            const result = await Achievement.updateOne(
                {
                    userId,
                    achievementId: item.achievementId
                },
                {
                    $setOnInsert: {
                        userId,
                        ...achievementData,
                        unlockedAt: new Date()
                    }
                },
                { upsert: true }
            );

            if (result.upsertedCount > 0) {
                const unlocked = await Achievement.findOne({
                    userId,
                    achievementId: item.achievementId
                });

                if (unlocked) {
                    newlyUnlocked.push(unlocked);
                }
            }
        }

        res.json({
            success: true,
            message: "Task completed! XP awarded.",
            xpEarned: XP_PER_TASK,
            totalXP: user.totalXP,
            currentLevel: user.currentLevel,
            progress: goal.progress,
            newlyUnlocked,
            goal
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


// ADD TASK
router.post("/:goalId/tasks", async (req, res) => {
    try {
        const { goalId } = req.params;

        if (!validId(goalId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Goal ID"
            });
        }

        const {
            title,
            topic,
            description,
            estimatedMinutes,
            deadline,
            priority,
            scheduleType,
            repeatDays,
            fixedStartTime,
            fixedEndTime
        } = req.body;

        if (!title || !title.trim()) {
            return res.status(400).json({
                success: false,
                message: "Task title is required"
            });
        }

        const minutes = Number(estimatedMinutes);

        if (!Number.isFinite(minutes) || minutes < 1) {
            return res.status(400).json({
                success: false,
                message: "Estimated minutes must be at least 1"
            });
        }

        const goal = await Goal.findOne({
            _id: goalId,
            userId: req.user.userId
        });

        if (!goal) {
            return res.status(404).json({
                success: false,
                message: "Goal not found"
            });
        }

        const taskDeadline = deadline
            ? new Date(deadline)
            : goal.deadline;

        if (Number.isNaN(taskDeadline.getTime())) {
            return res.status(400).json({
                success: false,
                message: "Invalid task deadline"
            });
        }

        const taskPriority = priority || goal.priority;

        if (!["High", "Medium", "Low"].includes(taskPriority)) {
            return res.status(400).json({
                success: false,
                message: "Invalid task priority"
            });
        }

        const taskType = scheduleType === "fixed"
            ? "fixed"
            : "flexible";

        if (taskType === "fixed") {
            if (!Array.isArray(repeatDays) || repeatDays.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: "Select at least one repeat day."
                });
            }

            const validDays = [
                "Monday", "Tuesday", "Wednesday",
                "Thursday", "Friday", "Saturday", "Sunday"
            ];

            if (!repeatDays.every(day => validDays.includes(day))) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid repeat days."
                });
            }

            if (
                !fixedStartTime ||
                !fixedEndTime ||
                !/^([01]\d|2[0-3]):[0-5]\d$/.test(fixedStartTime) ||
                !/^([01]\d|2[0-3]):[0-5]\d$/.test(fixedEndTime) ||
                fixedStartTime >= fixedEndTime
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Enter valid fixed start and end times."
                });
            }

            const fixedDuration =
                Number(fixedEndTime.slice(0, 2)) * 60 +
                Number(fixedEndTime.slice(3)) -
                Number(fixedStartTime.slice(0, 2)) * 60 -
                Number(fixedStartTime.slice(3));

            if (fixedDuration !== minutes) {
                return res.status(400).json({
                    success: false,
                    message: "Estimated minutes must match the fixed time duration."
                });
            }
        }

        goal.tasks.push({
            title: title.trim(),
            topic: topic || "",
            description: description || "",
            estimatedMinutes: minutes,
            deadline: taskDeadline,
            priority: taskPriority,
            scheduleType: taskType,
            repeatDays: taskType === "fixed" ? repeatDays : [],
            fixedStartTime: taskType === "fixed" ? fixedStartTime : null,
            fixedEndTime: taskType === "fixed" ? fixedEndTime : null,
            status: "pending",
            source: req.body?.source === "ai" ? "ai" : "manual"
        });

        goal.status = "active";

        const completed = goal.tasks.filter(
            task => task.status === "completed"
        ).length;

        goal.progress = Math.round(
            (completed / goal.tasks.length) * 100
        );

        await goal.save();

        res.status(201).json({
            success: true,
            message: "Task added successfully",
            goal
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


// UPDATE TASK (TITLE + FIXED / FLEXIBLE SCHEDULE)
router.patch("/:goalId/tasks/:taskId/update", async (req, res) => {
    try {
        const { goalId, taskId } = req.params;

        if (!validId(goalId) || !validId(taskId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Goal ID or Task ID"
            });
        }

        const goal = await Goal.findOne({
            _id: goalId,
            userId: req.user.userId
        });

        if (!goal) {
            return res.status(404).json({
                success: false,
                message: "Goal not found"
            });
        }

        const task = goal.tasks.id(taskId);

        if (!task) {
            return res.status(404).json({
                success: false,
                message: "Task not found"
            });
        }

        if (task.status === "completed") {
            return res.status(400).json({
                success: false,
                message: "Completed tasks cannot be edited."
            });
        }

        const {
            title,
            topic,
            description,
            scheduleType,
            repeatDays,
            fixedStartTime,
            fixedEndTime,
            estimatedMinutes,
            deadline,
            priority
        } = req.body;

        if (title !== undefined) {
            if (typeof title !== "string" || !title.trim()) {
                return res.status(400).json({
                    success: false,
                    message: "Task title cannot be empty."
                });
            }
            task.title = title.trim();
        }

        if (topic !== undefined) task.topic = topic;
        if (description !== undefined) task.description = description;

        if (priority !== undefined) {
            if (!["High", "Medium", "Low"].includes(priority)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid task priority."
                });
            }
            task.priority = priority;
        }

        if (deadline !== undefined) {
            const parsedDeadline = new Date(deadline);

            if (Number.isNaN(parsedDeadline.getTime())) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid task deadline."
                });
            }

            task.deadline = parsedDeadline;
        }

        const newType = scheduleType || task.scheduleType || "flexible";

        if (!["fixed", "flexible"].includes(newType)) {
            return res.status(400).json({
                success: false,
                message: "Invalid schedule type."
            });
        }

        if (newType === "fixed") {
            const startTime = fixedStartTime ?? task.fixedStartTime;
            const endTime = fixedEndTime ?? task.fixedEndTime;
            const days = repeatDays ?? task.repeatDays;

            const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

            const validDays = [
                "Monday", "Tuesday", "Wednesday",
                "Thursday", "Friday", "Saturday", "Sunday"
            ];

            if (
                !timePattern.test(startTime || "") ||
                !timePattern.test(endTime || "") ||
                startTime >= endTime
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Enter valid fixed start and end times."
                });
            }

            if (
                !Array.isArray(days) ||
                days.length === 0 ||
                !days.every(day => validDays.includes(day)) ||
                new Set(days).size !== days.length
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Select valid repeat days."
                });
            }

            const startMinutes =
                Number(startTime.slice(0, 2)) * 60 +
                Number(startTime.slice(3));

            const endMinutes =
                Number(endTime.slice(0, 2)) * 60 +
                Number(endTime.slice(3));

            const duration = endMinutes - startMinutes;

            if (
                estimatedMinutes !== undefined &&
                Number(estimatedMinutes) !== duration
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Estimated minutes must match fixed time duration."
                });
            }

            task.scheduleType = "fixed";
            task.fixedStartTime = startTime;
            task.fixedEndTime = endTime;
            task.repeatDays = days;
            task.estimatedMinutes = duration;

        } else {
            const minutes = Number(
                estimatedMinutes ?? task.estimatedMinutes
            );

            if (!Number.isFinite(minutes) || minutes < 1) {
                return res.status(400).json({
                    success: false,
                    message: "Estimated minutes must be at least 1."
                });
            }

            task.scheduleType = "flexible";
            task.estimatedMinutes = minutes;
            task.repeatDays = [];
            task.fixedStartTime = null;
            task.fixedEndTime = null;
        }

        await goal.save();

        res.json({
            success: true,
            message: "Task updated successfully.",
            task
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


// UPDATE GOAL
router.patch("/:goalId/update", async (req, res) => {
    try {
        const { goalId } = req.params;

        if (!validId(goalId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Goal ID"
            });
        }

        const goal = await Goal.findOne({
            _id: goalId,
            userId: req.user.userId
        });

        if (!goal) {
            return res.status(404).json({
                success: false,
                message: "Goal not found"
            });
        }

        const {
            title,
            topic,
            description,
            goalType,
            estimatedMinutes,
            deadline,
            priority,
            dailyAvailableMinutes,
            source
        } = req.body;

        if (title !== undefined) {
            if (typeof title !== "string" || !title.trim()) {
                return res.status(400).json({
                    success: false,
                    message: "Goal title cannot be empty"
                });
            }
            goal.title = title.trim();
        }

        if (description !== undefined) goal.description = description;
        if (goalType !== undefined) goal.goalType = goalType;

        if (deadline !== undefined) {
            const parsed = new Date(deadline);

            if (Number.isNaN(parsed.getTime())) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid deadline"
                });
            }

            goal.deadline = parsed;
        }

        if (priority !== undefined) {
            if (!["High", "Medium", "Low"].includes(priority)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid priority"
                });
            }
            goal.priority = priority;
        }

        if (dailyAvailableMinutes !== undefined) {
            const minutes = Number(dailyAvailableMinutes);

            if (!Number.isFinite(minutes) || minutes < 1) {
                return res.status(400).json({
                    success: false,
                    message: "Daily available minutes must be at least 1"
                });
            }

            goal.dailyAvailableMinutes = minutes;
        }

        await goal.save();

        res.json({
            success: true,
            message: "Goal updated successfully",
            goal
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// DELETE GOAL
router.delete("/:goalId", async (req, res) => {
    try {
        const { goalId } = req.params;

        if (!validId(goalId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Goal ID"
            });
        }

        const goal = await Goal.findOneAndDelete({
            _id: goalId,
            userId: req.user.userId
        });

        if (!goal) {
            return res.status(404).json({
                success: false,
                message: "Goal not found"
            });
        }

        res.json({
            success: true,
            message: "Goal and its tasks deleted successfully"
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// GET GOAL DETAILS
router.get("/:goalId", async (req, res) => {
    try {
        const { goalId } = req.params;

        if (!validId(goalId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Goal ID"
            });
        }

        const goal = await Goal.findOne({
            _id: goalId,
            userId: req.user.userId
        });

        if (!goal) {
            return res.status(404).json({
                success: false,
                message: "Goal not found"
            });
        }

        res.json({
            success: true,
            goal
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

export default router;
