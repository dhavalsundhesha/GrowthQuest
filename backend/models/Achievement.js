
import mongoose from "mongoose";

const achievementSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        achievementId: {
            type: String,
            required: true
        },

        title: {
            type: String,
            required: true
        },

        description: {
            type: String,
            required: true
        },

        icon: {
            type: String,
            default: "🏆"
        },

        category: {
            type: String,
            enum: ["Learning", "Consistency", "XP", "Mastery"],
            default: "Learning"
        },

        xpReward: {
            type: Number,
            default: 0,
            min: 0
        },

        unlockedAt: {
            type: Date,
            default: Date.now
        }
    },
    {
        timestamps: true
    }
);

// Prevent duplicate achievements for the same user
achievementSchema.index(
    { userId: 1, achievementId: 1 },
    { unique: true }
);

const Achievement = mongoose.model(
    "Achievement",
    achievementSchema
);

export default Achievement;
