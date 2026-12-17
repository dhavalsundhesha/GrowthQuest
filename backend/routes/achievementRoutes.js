
import express from "express";
import protect from "../middleware/authMiddleware.js";
import Achievement from "../models/Achievement.js";
import User from "../models/User.js";

import Post from "../models/Post.js";

const router = express.Router();

router.use(protect);

// Achievement definitions
const ACHIEVEMENTS = [
    {
        achievementId: "first_mission",
        title: "First Mission",
        description: "Complete your first learning mission.",
        icon: "🎯",
        category: "Learning",
        xpReward: 10
    },
    {
        achievementId: "missions_10",
        title: "Mission Explorer",
        description: "Complete 10 learning missions.",
        icon: "🚀",
        category: "Learning",
        xpReward: 25
    },
    {
        achievementId: "xp_100",
        title: "Century Club",
        description: "Earn 100 total XP.",
        icon: "💯",
        category: "XP",
        xpReward: 20
    },
    {
        achievementId: "xp_500",
        title: "XP Master",
        description: "Earn 500 total XP.",
        icon: "🏆",
        category: "XP",
        xpReward: 50
    }
];

// GET AND CHECK ACHIEVEMENTS
router.get("/", async (req, res) => {
    try {
        const userId = req.user.userId;

        const user = await User.findById(userId);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        const completedGoals = await Achievement.find({ userId });

        const completedCount = await import("../models/Goal.js")
            .then(async ({ default: Goal }) => {
                const goals = await Goal.find({ userId });

                return goals.reduce(
                    (total, goal) =>
                        total + (goal.tasks || []).filter(
                            task => task.status === "completed"
                        ).length,
                    0
                );
            });

        const unlocked = [];

        for (const item of ACHIEVEMENTS) {
            let eligible = false;

            if (item.achievementId === "first_mission") {
                eligible = completedCount >= 1;
            }

            if (item.achievementId === "missions_10") {
                eligible = completedCount >= 10;
            }

            if (item.achievementId === "xp_100") {
                eligible = user.totalXP >= 100;
            }

            if (item.achievementId === "xp_500") {
                eligible = user.totalXP >= 500;
            }

            if (eligible) {
                const alreadyUnlocked = completedGoals.some(
                    achievement =>
                        achievement.achievementId === item.achievementId
                );

                if (!alreadyUnlocked) {
                    const achievement = await Achievement.create({
                        userId,
                        ...item
                    });

                    unlocked.push(achievement);
                }
            }
        }

        const achievements = await Achievement.find({ userId })
            .sort({ unlockedAt: -1 });

        res.json({
            success: true,
            total: achievements.length,
            achievements,
            newlyUnlocked: unlocked
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// CREATE COMMUNITY POST
router.post("/posts", async (req, res) => {
    try {
        const { content } = req.body;
        const userId = req.user._id || req.user.id;

        if (!content || !content.trim()) {
            return res.status(400).json({
                success: false,
                message: "Post content is required"
            });
        }

        const post = await Post.create({
            userId,
            content: content.trim()
        });

        const populatedPost = await Post.findById(post._id)
            .populate("userId", "name currentLevel totalXP");

        res.status(201).json({
            success: true,
            post: populatedPost
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// GET COMMUNITY POSTS
router.get("/posts", async (req, res) => {
    try {
        const posts = await Post.find()
            .populate("userId", "name currentLevel totalXP")
            .populate("likes", "name")
            .sort({ createdAt: -1 });

        res.json({
            success: true,
            posts
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

export default router;
