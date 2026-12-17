
import express from "express";
import UserAvailability from "../models/UserAvailability.js";
import Goal from "../models/Goal.js";
import protect from "../middleware/authMiddleware.js";
import { generateDailySchedule } from "../services/schedulerService.js";

const router = express.Router();

router.use(protect);

const validTime = (time) =>
    typeof time === "string" &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(time);

const validDays = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday"
];

// DEFAULT AVAILABILITY
async function getOrCreateAvailability(userId) {
    let availability = await UserAvailability.findOne({ userId });

    if (!availability) {
        availability = await UserAvailability.create({
            userId,
            dailyStartTime: "14:30",
            dailyEndTime: "22:00",
            unavailableSlots: [],
            availableDays: ["Saturday", "Sunday"],
            holidays: [
                "Monday",
                "Tuesday",
                "Wednesday",
                "Thursday",
                "Friday"
            ]
        });
    }

    return availability;
}

// GET MY AVAILABILITY
router.get("/availability", async (req, res) => {
    try {
        const availability = await getOrCreateAvailability(
            req.user.userId
        );

        res.json({
            success: true,
            availability
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// SAVE USER AVAILABILITY
router.post("/availability", async (req, res) => {
    try {
        const {
            dailyStartTime,
            dailyEndTime,
            unavailableSlots = [],
            availableDays = []
        } = req.body;

        if (
            !validTime(dailyStartTime) ||
            !validTime(dailyEndTime) ||
            dailyStartTime >= dailyEndTime
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide valid daily start and end times."
            });
        }

        if (
            !Array.isArray(unavailableSlots) ||
            !Array.isArray(availableDays)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid availability data."
            });
        }

        for (const slot of unavailableSlots) {
            if (
                !validTime(slot.startTime) ||
                !validTime(slot.endTime) ||
                slot.startTime >= slot.endTime ||
                slot.startTime < dailyStartTime ||
                slot.endTime > dailyEndTime
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid unavailable time slot."
                });
            }
        }

        if (
            availableDays.length === 0 ||
            !availableDays.every(day => validDays.includes(day)) ||
            new Set(availableDays).size !== availableDays.length
        ) {
            return res.status(400).json({
                success: false,
                message: "Please select at least one valid weekday."
            });
        }

        const availability = await UserAvailability.findOneAndUpdate(
            { userId: req.user.userId },
            {
                $set: {
                    dailyStartTime,
                    dailyEndTime,
                    unavailableSlots,
                    availableDays,
                    holidays: validDays.filter(
                        day => !availableDays.includes(day)
                    )
                }
            },
            {
                new: true,
                upsert: true,
                runValidators: true,
                setDefaultsOnInsert: true
            }
        );

        res.json({
            success: true,
            message: "Availability saved successfully.",
            availability
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// GENERATE TODAY'S SCHEDULE
router.get("/today", async (req, res) => {
    try {
        await getOrCreateAvailability(req.user.userId);

        const result = await generateDailySchedule(
            req.user.userId
        );

        const todayDate = new Intl.DateTimeFormat("en-CA", {
            timeZone: "Asia/Kolkata",
            year: "numeric",
            month: "2-digit",
            day: "2-digit"
        }).format(new Date());

        const todayTasks = (result.schedule || []).filter(task => {
            const taskDate = task.date instanceof Date
                ? new Intl.DateTimeFormat("en-CA", {
                    timeZone: "Asia/Kolkata",
                    year: "numeric",
                    month: "2-digit",
                    day: "2-digit"
                }).format(task.date)
                : String(task.date || "").slice(0, 10);

            return taskDate === todayDate;
        });

        res.json({
            success: true,
            date: todayDate,
            count: todayTasks.length,
            tasks: todayTasks,
            unscheduled: result.unscheduled || []
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            message: error.message
        });
    }
});


// GET ALL MY SCHEDULED TASKS
router.get("/all", async (req, res) => {
    try {
        await getOrCreateAvailability(req.user.userId);

        const result = await generateDailySchedule(
            req.user.userId
        );

        const tasks = result.schedule || [];

        res.json({
            success: true,
            count: tasks.length,
            tasks,
            unscheduled: result.unscheduled || []
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

export default router;
