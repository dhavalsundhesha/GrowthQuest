import express from "express";
import Goal from "../models/Goal.js";
import User from "../models/User.js";
import protect from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect);

// GET ROADMAP PROGRESS
router.get("/progress", async (req, res) => {
    try {
        const user = await User.findById(req.user.userId).select(
            "name totalXP currentLevel"
        );

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        const goals = await Goal.find({
            userId: req.user.userId
        }).select("tasks");

        const allTasks = goals.flatMap(goal => goal.tasks || []);

        const totalTasks = allTasks.length;

        const completedTasks = allTasks.filter(
            task => task.status === "completed"
        ).length;

        const pendingTasks = totalTasks - completedTasks;

        const levels = [
            { level: 1, name: "The Beginning", targetTasks: 10 },
            { level: 2, name: "Consistency", targetTasks: 20 },
            { level: 3, name: "Skill Builder", targetTasks: 30 },
            { level: 4, name: "The Creator", targetTasks: 40 },
            { level: 5, name: "Mastermind", targetTasks: 50 }
        ];

        const currentLevel = Math.max(
            1,
            Math.min(5, user.currentLevel || 1)
        );

        const roadmap = levels.map(level => {
            const previousTarget = (level.level - 1) * 10;

            const levelCompletedTasks = Math.max(
                0,
                Math.min(
                    10,
                    completedTasks - previousTarget
                )
            );

            const progress = Math.round(
                (levelCompletedTasks / 10) * 100
            );

            let status = "locked";

            if (level.level < currentLevel) {
                status = "completed";
            } else if (level.level === currentLevel) {
                status = "current";
            }

            return {
                ...level,
                status,
                completedTasks: levelCompletedTasks,
                progress,
                mission: {
                    title: `Complete ${level.targetTasks} total tasks`,
                    description: `Complete ${10} tasks in this level to build your progress.`,
                    target: 10,
                    completed: levelCompletedTasks,
                    progress
                }
            };
        });

        res.json({
            success: true,
            user: {
                name: user.name,
                totalXP: user.totalXP,
                currentLevel
            },
            statistics: {
                totalGoals: goals.length,
                totalTasks,
                completedTasks,
                pendingTasks
            },
            roadmap
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

export default router;