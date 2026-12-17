
import mongoose from "mongoose";

const DAYS = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday"
];

const taskSchema = new mongoose.Schema(
    {
        title: { type: String, required: true, trim: true },
        topic: { type: String, default: "" },
        description: { type: String, default: "" },

        source: {
            type: String,
            enum: ["manual", "ai"],
            default: "manual"
        },

        // Flexible or Fixed scheduling
        scheduleType: {
            type: String,
            enum: ["flexible", "fixed"],
            default: "flexible"
        },

        // Weekly repeat days for Fixed tasks
        repeatDays: {
            type: [{
                type: String,
                enum: DAYS
            }],
            default: []
        },

        // Fixed task timing
        fixedStartTime: {
            type: String,
            default: null
        },

        fixedEndTime: {
            type: String,
            default: null
        },

        estimatedMinutes: {
            type: Number,
            required: true,
            min: 1
        },

        deadline: {
            type: Date,
            required: true
        },

        priority: {
            type: String,
            enum: ["High", "Medium", "Low"],
            default: "Medium"
        },

        status: {
            type: String,
            enum: ["pending", "completed"],
            default: "pending"
        },

        scheduledDate: { type: Date, default: null },
        startTime: { type: String, default: null },
        endTime: { type: String, default: null },
        completedAt: { type: Date, default: null },
        completedOccurrences: {
            type: [String],
            default: []
        }
    },
    { timestamps: true }
);

const goalSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },

        title: {
            type: String,
            required: true,
            trim: true
        },

        description: {
            type: String,
            default: ""
        },

        goalType: {
            type: String,
            default: "General"
        },

        deadline: {
            type: Date,
            required: true
        },

        priority: {
            type: String,
            enum: ["High", "Medium", "Low"],
            default: "Medium"
        },

        tasks: [taskSchema],

        dailyAvailableMinutes: {
            type: Number,
            default: 120
        },

        status: {
            type: String,
            enum: ["active", "completed", "paused"],
            default: "active"
        },

        progress: {
            type: Number,
            default: 0
        }
    },
    { timestamps: true }
);

goalSchema.index({ userId: 1, status: 1 });

const Goal = mongoose.model("Goal", goalSchema);

export default Goal;
