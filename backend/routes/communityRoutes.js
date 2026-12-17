import mongoose from "mongoose";
import Post from "../models/Post.js";
import express from "express";
import User from "../models/User.js";
import protect from "../middleware/authMiddleware.js";
import Notification from "../models/Notification.js";

import Goal from "../models/Goal.js";



const router = express.Router();

// All community routes require login
router.use(protect);

// CREATE POST + REAL-TIME FEED + FOLLOWER NOTIFICATIONS
router.post("/posts", async (req, res) => {
    try {
        const { content } = req.body;

        const userId =
            req.user?.userId ||
            req.user?._id ||
            req.user?.id;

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
            .populate("userId", "name currentLevel totalXP profileImage")
            .populate("comments.userId", "name currentLevel");

        const io = req.app.get("io");




        // Notify followers of the post creator

        const author = await User.findById(userId)
            .select("name followers profileVisibility");

        if (!author) {
            throw new Error("Post author not found");
        }

        // Find followers using both relationship arrays
        const followersFromAuthor = author.followers || [];

        const followersFromUsers = await User.find({
            following: userId
        }).select("_id");

        const followerIds = [
            ...new Set([
                ...followersFromAuthor.map(id => id.toString()),
                ...followersFromUsers.map(user => user._id.toString())
            ])
        ];

        // PRIVACY-AWARE POST BROADCAST
        if (io) {
            const isPrivate =
                String(author.profileVisibility || "public").toLowerCase() === "private";

            if (isPrivate) {
                io.to(userId.toString()).emit("postCreated", populatedPost);

                followerIds.forEach(followerId => {
                    io.to(followerId).emit("postCreated", populatedPost);
                });
            } else {
                io.emit("postCreated", populatedPost);
            }
        }

        // PRIVACY-AWARE REAL-TIME POST BROADCAST
        if (io) {
            const isPrivate =
                String(author.profileVisibility || "public").toLowerCase() === "private";

            if (isPrivate) {
                io.to(userId.toString()).emit("postCreated", populatedPost);

                for (const followerId of followerIds) {
                    io.to(followerId).emit("postCreated", populatedPost);
                }
            } else {
                io.emit("postCreated", populatedPost);
            }
        }

        console.log("POST AUTHOR:", author.name);
        console.log("AUTHOR ID:", userId.toString());
        console.log("FOLLOWERS FOUND:", followerIds.length);

        for (const followerId of followerIds) {
            try {
                // Never notify the author
                if (followerId === userId.toString()) continue;

                const notification = await Notification.create({
                    recipient: followerId,
                    sender: userId,
                    type: "post",
                    postId: post._id,
                    message: `${author.name} shared a new community post`
                });

                console.log("POST NOTIFICATION CREATED:", notification._id);

                if (io) {
                    io.to(followerId).emit("newNotification", notification);
                }
            } catch (notificationError) {
                console.error("POST NOTIFICATION ERROR:", notificationError);
            }
        }

        return res.status(201).json({
            success: true,
            message: "Post created successfully",
            post: populatedPost
        });

    } catch (error) {
        console.error("CREATE POST ERROR:", error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// GET COMMUNITY POSTS - RESPECT PRIVATE PROFILE SETTINGS
router.get("/posts", async (req, res) => {
    res.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
    try {
        const currentUserId =
            req.user?.userId ||
            req.user?._id ||
            req.user?.id;

        if (!currentUserId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required"
            });
        }

        // Only public profiles, own profile and accepted connections
        // are allowed to appear in this feed.

        const visibleUsers = await User.find({
            $or: [
                { profileVisibility: "public" },
                { _id: currentUserId },
                { acceptedConnections: currentUserId }
            ]
        }).select("_id");

        const visibleUserIds = visibleUsers.map(user => user._id);

        const debugUsers = await User.find({})
            .select("name profileVisibility followers acceptedConnections following")
            .lean();

        console.log("PRIVACY RELATIONSHIP CHECK:");

        debugUsers.forEach(user => {
            console.log({
                name: user.name,
                id: user._id.toString(),
                privacy: user.profileVisibility,
                isOwner: user._id.toString() === currentUserId.toString(),
                isFollower: (user.followers || []).some(
                    id => id.toString() === currentUserId.toString()
                ),
                isAccepted: (user.acceptedConnections || []).some(
                    id => id.toString() === currentUserId.toString()
                )
            });
        });

        const privateUsers = await User.find({})
            .select("name profileVisibility");

        console.log("CURRENT LOGIN ID:", currentUserId.toString());

        console.log(
            "PROFILE PRIVACY:",
            privateUsers.map(user => ({
                name: user.name,
                privacy: user.profileVisibility
            }))
        );

        console.log(
            "VISIBLE USER IDS:",
            visibleUserIds.map(id => id.toString())
        );

        const posts = await Post.find({
            userId: { $in: visibleUserIds }
        })
            .populate("userId", "name currentLevel totalXP profileImage")
            .populate("likes", "name")
            .populate("comments.userId", "name currentLevel")
            .sort({ createdAt: -1 });

        const formattedPosts = posts.map(post => {
            const validLikes = (post.likes || []).filter(
                user => user && user._id
            );

            return {
                ...post.toObject(),
                likes: validLikes,
                likedByMe: validLikes.some(
                    user => user._id.toString() === currentUserId.toString()
                )
            };
        });

        return res.json({
            success: true,
            posts: formattedPosts
        });

    } catch (error) {
        console.error("GET POSTS ERROR:", error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// GET COMMUNITY USERS
router.get("/users", async (req, res) => {
    try {
        const currentUserId =
            req.user.userId || req.user._id || req.user.id;

        const users = await User.find({
            _id: { $ne: currentUserId }
        })
            .select("name totalXP currentLevel streak createdAt profileImage")
            .sort({ totalXP: -1 })
            .lean();

        const formattedUsers = users.map(user => ({
            id: user._id.toString(),
            name: user.name,
            profileImage: user.profileImage || "",
            username: "",
            level: user.currentLevel || 1,
            xp: user.totalXP || 0,
            streak: user.streak || 0,
            skill: "Learning"
        }));
        res.json({
            success: true,
            count: formattedUsers.length,
            users: formattedUsers
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


// GET SINGLE COMMUNITY USER PROFILE - PRIVATE PROFILE SECURITY
router.get("/users/:userId", async (req, res) => {
    try {
        const { userId } = req.params;

        const currentUserId =
            req.user?.userId ||
            req.user?._id ||
            req.user?.id;

        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID"
            });
        }

        const user = await User.findById(userId)
            .select(
                "name totalXP currentLevel streak profileImage followers following followRequests acceptedConnections profileVisibility createdAt"
            )
            .lean();

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        const isOwner =
            user._id.toString() === currentUserId.toString();

        const isFollowing = (user.followers || []).some(
            id => id.toString() === currentUserId.toString()
        );

        const requestPending = (user.followRequests || []).some(
            id => id.toString() === currentUserId.toString()
        );

        const isPrivate = user.profileVisibility === "private";

        const isAcceptedConnection =
            (user.acceptedConnections || []).some(
                id => id.toString() === currentUserId.toString()
            );

        const canViewPosts =
            isOwner || !isPrivate || isAcceptedConnection;

        // Count posts without revealing their contents
        const postCount = await Post.countDocuments({
            userId: user._id
        });

        const profile = {
            id: user._id,
            name: user.name,
            profileImage: user.profileImage || "",
            profileVisibility: user.profileVisibility || "public",
            postCount,
            followersCount: user.followers?.length || 0,
            followingCount: user.following?.length || 0,
            createdAt: user.createdAt,
            isOwner,
            isFollowing,
            requestPending,
            canViewPosts
        };

        // Hide private profile details from non-followers
        if (!canViewPosts) {
            return res.json({
                success: true,
                profile,
                posts: []
            });
        }

        profile.totalXP = user.totalXP || 0;
        profile.currentLevel = user.currentLevel || 1;
        profile.streak = user.streak || 0;

        const posts = await Post.find({
            userId: user._id
        })
            .populate("userId", "name currentLevel totalXP profileImage")
            .populate("likes", "name")
            .populate("comments.userId", "name currentLevel")
            .sort({ createdAt: -1 })
            .lean();

        return res.json({
            success: true,
            profile,
            posts
        });

    } catch (error) {
        console.error("GET USER PROFILE ERROR:", error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


// GET CONNECTED LEARNERS GROWTH COMMUNITY
router.get("/growth-community", async (req, res) => {
    try {
        const currentUserId =
            req.user?.userId ||
            req.user?._id ||
            req.user?.id;

        if (!currentUserId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required"
            });
        }

        const currentUser = await User.findById(currentUserId)
            .select("following acceptedConnections");

        if (!currentUser) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        // Include followed users and accepted connections
        const connectionIds = [
            ...new Set([
                ...(currentUser.following || []).map(id => id.toString()),
                ...(currentUser.acceptedConnections || []).map(id => id.toString())
            ])
        ];

        const learners = await User.find({
            _id: { $in: connectionIds }
        })
            .select("name totalXP currentLevel streak profileVisibility profileImage")
            .lean();



        const learnerIds = learners.map(user => user._id);

        const goals = await Goal.find({
            userId: { $in: learnerIds }
        })
            .select("userId title status progress tasks")
            .lean();

        const growthCommunity = learners.map(user => {
            const userGoals = goals.filter(
                goal => goal.userId.toString() === user._id.toString()
            );

            const totalGoals = userGoals.length;

            const completedGoals = userGoals.filter(
                goal => goal.status === "completed"
            ).length;

            const totalTasks = userGoals.reduce(
                (sum, goal) => sum + (goal.tasks?.length || 0),
                0
            );

            const completedTasks = userGoals.reduce(
                (sum, goal) =>
                    sum + (goal.tasks || []).filter(
                        task => task.status === "completed"
                    ).length,
                0
            );

            // ACTIVE GOALS
            const activeGoals = userGoals
                .filter(goal => goal.status === "active")
                .map(goal => ({
                    id: goal._id,
                    title: goal.title,
                    progress: goal.progress || 0,
                    deadline: goal.deadline
                }));

            // RECENT MILESTONES
            const recentAchievements = userGoals
                .flatMap(goal =>
                    (goal.tasks || [])
                        .filter(task =>
                            task.status === "completed" && task.completedAt
                        )
                        .map(task => ({
                            id: task._id,
                            title: task.title,
                            goalTitle: goal.title,
                            completedAt: task.completedAt,
                            icon: "🏆"
                        }))
                )
                .sort(
                    (a, b) =>
                        new Date(b.completedAt) - new Date(a.completedAt)
                )
                .slice(0, 3);

            // RETURN LEARNER DATA
            return {
                id: user._id,
                name: user.name,
                profileImage: user.profileImage || "",
                level: user.currentLevel || 1,
                xp: user.totalXP || 0,
                streak: user.streak || 0,
                totalGoals,
                completedGoals,
                totalTasks,
                completedTasks,

                progress: totalTasks
                    ? Math.round((completedTasks / totalTasks) * 100)
                    : 0,

                activeGoals,
                recentAchievements
            };
        });

        return res.json({
            success: true,
            count: growthCommunity.length,
            learners: growthCommunity
        });

    } catch (error) {
        console.error("GROWTH COMMUNITY ERROR:", error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// GET DYNAMIC COMMUNITY STATS
router.get("/stats", async (req, res) => {
    try {
        const currentUserId =
            req.user?.userId ||
            req.user?._id ||
            req.user?.id;

        if (!currentUserId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required"
            });
        }

        const [totalMembers, currentUser] = await Promise.all([
            User.countDocuments(),
            User.findById(currentUserId)
                .select("name totalXP currentLevel following")
                .lean()
        ]);

        if (!currentUser) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        res.json({
            success: true,
            stats: {
                totalMembers,
                followingCount: currentUser.following?.length || 0,
                currentLevel: currentUser.currentLevel || 1,
                totalXP: currentUser.totalXP || 0
            }
        });

    } catch (error) {
        console.error("COMMUNITY STATS ERROR:", error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


// GET MY NOTIFICATIONS
router.get("/notifications", async (req, res) => {
    try {
        const userId =
            req.user?.userId ||
            req.user?._id ||
            req.user?.id;

        const notifications = await Notification.find({
            recipient: userId
        })
            .populate("sender", "name currentLevel profileImage")
            .populate("postId", "_id")
            .sort({ createdAt: -1 })
            .limit(50)
            .lean();

        const unreadCount = await Notification.countDocuments({
            recipient: userId,
            isRead: false
        });

        res.json({
            success: true,
            notifications,
            unreadCount
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// MARK ONE NOTIFICATION AS READ
router.patch("/notifications/:id/read", async (req, res) => {
    try {
        const userId =
            req.user?.userId ||
            req.user?._id ||
            req.user?.id;

        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid notification ID"
            });
        }

        const notification = await Notification.findOneAndUpdate(
            {
                _id: req.params.id,
                recipient: userId
            },
            {
                isRead: true
            },
            {
                returnDocument: "after"
            }
        );

        if (!notification) {
            return res.status(404).json({
                success: false,
                message: "Notification not found"
            });
        }

        res.json({
            success: true,
            message: "Notification marked as read"
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// MARK ALL NOTIFICATIONS AS READ
router.patch("/notifications/read-all", async (req, res) => {
    try {
        const userId =
            req.user?.userId ||
            req.user?._id ||
            req.user?.id;

        await Notification.updateMany(
            {
                recipient: userId,
                isRead: false
            },
            {
                isRead: true
            }
        );

        res.json({
            success: true,
            message: "All notifications marked as read"
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});



// GET XP LEADERBOARD
router.get("/leaderboard", async (req, res) => {
    try {
        const users = await User.find()
            .select("name totalXP currentLevel streak profileImage")
            .sort({ totalXP: -1 })
            .limit(50)
            .lean();

        const leaderboard = users.map((user, index) => ({
            rank: index + 1,
            id: user._id,
            name: user.name,
            profileImage: user.profileImage || "",
            level: user.currentLevel || 1,
            xp: user.totalXP || 0,
            streak: user.streak || 0
        }));

        res.json({
            success: true,
            count: leaderboard.length,
            leaderboard
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Could not load leaderboard"
        });
    }
});




// FOLLOW USER OR SEND PRIVATE FOLLOW REQUEST
router.post("/follow/:userId", async (req, res) => {
    try {
        const currentUserId =
            req.user?.userId || req.user?._id || req.user?.id;

        const targetUserId = req.params.userId;

        if (!currentUserId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required"
            });
        }

        if (!mongoose.Types.ObjectId.isValid(targetUserId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID"
            });
        }

        if (currentUserId.toString() === targetUserId.toString()) {
            return res.status(400).json({
                success: false,
                message: "You cannot follow yourself"
            });
        }

        const [currentUser, targetUser] = await Promise.all([
            User.findById(currentUserId),
            User.findById(targetUserId)
        ]);

        if (!currentUser || !targetUser) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        const alreadyFollowing = currentUser.following.some(
            id => id.toString() === targetUserId.toString()
        );

        if (alreadyFollowing) {
            return res.json({
                success: true,
                status: "following",
                message: "You are already following this user"
            });
        }

        const isPrivate = targetUser.profileVisibility === "private";

        if (isPrivate) {
            const alreadyRequested = (targetUser.followRequests || []).some(
                id => id.toString() === currentUserId.toString()
            );

            if (alreadyRequested) {
                return res.json({
                    success: true,
                    status: "requested",
                    message: "Follow request already sent"
                });
            }

            targetUser.followRequests.addToSet(currentUserId);
            await targetUser.save();

            try {
                const notification = await Notification.create({
                    recipient: targetUserId,
                    sender: currentUserId,
                    type: "follow",
                    message: `${currentUser.name} sent you a follow request`
                });

                const io = req.app.get("io");

                if (io) {
                    io.to(targetUserId.toString()).emit(
                        "newNotification",
                        notification
                    );
                }
            } catch (notificationError) {
                console.error("FOLLOW REQUEST NOTIFICATION ERROR:", notificationError);
            }

            return res.json({
                success: true,
                status: "requested",
                message: "Follow request sent successfully"
            });
        }

        currentUser.following.addToSet(targetUserId);
        targetUser.followers.addToSet(currentUserId);

        await Promise.all([
            currentUser.save(),
            targetUser.save()
        ]);


        const verifyTarget = await User.findById(targetUserId)
            .select("name followers following");

        const verifyCurrent = await User.findById(currentUserId)
            .select("name followers following");
        console.log(
            "CURRENT FOLLOWING:",
            verifyCurrent?.following?.map(id => id.toString())
        );

        try {
            const notification = await Notification.create({
                recipient: targetUserId,
                sender: currentUserId,
                type: "follow",
                message: `${currentUser.name} started following you`
            });

            const io = req.app.get("io");

            if (io) {
                io.to(targetUserId.toString()).emit(
                    "newNotification",
                    notification
                );
            }
        } catch (notificationError) {
            console.error("FOLLOW NOTIFICATION ERROR:", notificationError);
        }

        return res.json({
            success: true,
            status: "following",
            message: "User followed successfully"
        });

    } catch (error) {
        console.error("FOLLOW ERROR:", error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});



// UNFOLLOW USER - REMOVE ALL PRIVATE ACCESS
router.delete("/follow/:userId", async (req, res) => {
    try {
        const currentUserId =
            req.user?.userId || req.user?._id || req.user?.id;

        const targetUserId = req.params.userId;

        if (!currentUserId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required"
            });
        }

        if (
            !mongoose.Types.ObjectId.isValid(targetUserId) ||
            currentUserId.toString() === targetUserId.toString()
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid target user"
            });
        }

        const targetUser = await User.findById(targetUserId);

        if (!targetUser) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        console.log("UNFOLLOW REQUEST:", {
            currentUserId: currentUserId.toString(),
            targetUserId: targetUserId.toString()
        });

        const [currentResult, targetResult] = await Promise.all([
            User.updateOne(
                { _id: currentUserId },
                {
                    $pull: {
                        following: targetUserId,
                        acceptedConnections: targetUserId
                    }
                }
            ),

            User.updateOne(
                { _id: targetUserId },
                {
                    $pull: {
                        followers: currentUserId,
                        acceptedConnections: currentUserId
                    }
                }
            )
        ]);

        const [currentUser, updatedTarget] = await Promise.all([
            User.findById(currentUserId)
                .select("following acceptedConnections")
                .lean(),

            User.findById(targetUserId)
                .select("followers acceptedConnections")
                .lean()
        ]);

        console.log("UNFOLLOW VERIFICATION:", {
            currentUserFollowing: currentUser.following.map(String),
            currentUserAccepted: currentUser.acceptedConnections.map(String),
            targetUserFollowers: updatedTarget.followers.map(String),
            targetUserAccepted: updatedTarget.acceptedConnections.map(String),
            currentModified: currentResult.modifiedCount,
            targetModified: targetResult.modifiedCount
        });

        return res.json({
            success: true,
            message: "Unfollow successful. Private access removed."
        });

    } catch (error) {
        console.error("UNFOLLOW ERROR:", error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
});



// GET MY FOLLOWERS
router.get("/followers", async (req, res) => {
    try {
        const currentUserId =
            req.user?.userId || req.user?._id || req.user?.id;

        const user = await User.findById(currentUserId)
            .populate("followers", "name currentLevel profileImage");

        return res.json({
            success: true,
            followers: user?.followers || []
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


// GET MY FOLLOWING LIST
router.get("/following", async (req, res) => {
    try {
        const currentUserId =
            req.user?.userId || req.user?._id || req.user?.id;

        const user = await User.findById(currentUserId)
            .populate("following", "name currentLevel profileImage");

        return res.json({
            success: true,
            following: user?.following || []
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


// GET INCOMING FOLLOW REQUESTS
router.get("/follow-requests", async (req, res) => {
    try {
        const currentUserId =
            req.user?.userId || req.user?._id || req.user?.id;

        const user = await User.findById(currentUserId)
            .populate("followRequests", "name currentLevel profileImage");

        return res.json({
            success: true,
            requests: user?.followRequests || []
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});



// ACCEPT FOLLOW REQUEST - MUTUAL PRIVATE PROFILE ACCESS
router.patch("/follow-requests/:requesterId/accept", async (req, res) => {
    try {
        const currentUserId =
            req.user?.userId || req.user?._id || req.user?.id;

        const { requesterId } = req.params;

        if (!currentUserId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required"
            });
        }

        if (!mongoose.Types.ObjectId.isValid(requesterId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid requester ID"
            });
        }

        if (currentUserId.toString() === requesterId.toString()) {
            return res.status(400).json({
                success: false,
                message: "You cannot accept your own request"
            });
        }

        const currentUser = await User.findOne({
            _id: currentUserId,
            followRequests: requesterId
        });

        if (!currentUser) {
            return res.status(404).json({
                success: false,
                message: "Follow request not found"
            });
        }

        const requester = await User.findById(requesterId);

        if (!requester) {
            return res.status(404).json({
                success: false,
                message: "Requester not found"
            });
        }

        // Remove request and maintain normal follow relationship
        await User.updateOne(
            { _id: currentUserId },
            {
                $pull: { followRequests: requesterId },
                $addToSet: {
                    followers: requesterId,
                    acceptedConnections: requesterId
                }
            }
        );

        await User.updateOne(
            { _id: requesterId },
            {
                $addToSet: {
                    following: currentUserId,
                    acceptedConnections: currentUserId
                }
            }
        );

        // Notify requester
        try {
            const notification = await Notification.create({
                recipient: requesterId,
                sender: currentUserId,
                type: "follow",
                message: `${currentUser.name} accepted your follow request`
            });

            const io = req.app.get("io");

            const author = await User.findById(userId)
                .select("name followers following acceptedConnections profileVisibility");

            if (!author) {
                return res.status(404).json({
                    success: false,
                    message: "Post author not found"
                });
            }

            const followersFromUsers = await User.find({
                following: userId
            }).select("_id");

            const followerIds = [
                ...new Set([
                    ...(author.followers || []).map(id => id.toString()),
                    ...followersFromUsers.map(user => user._id.toString())
                ])
            ];

            if (io) {
                io.to(requesterId.toString()).emit(
                    "newNotification",
                    notification
                );
            }
        } catch (notificationError) {
            console.error(
                "ACCEPT REQUEST NOTIFICATION ERROR:",
                notificationError
            );
        }

        return res.json({
            success: true,
            message: "Follow request accepted. Mutual profile access enabled.",
            accepted: true
        });

    } catch (error) {
        console.error("ACCEPT FOLLOW REQUEST ERROR:", error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
});



// REJECT FOLLOW REQUEST
router.patch("/follow-requests/:requesterId/reject", async (req, res) => {
    try {
        const currentUserId =
            req.user?.userId || req.user?._id || req.user?.id;

        const requesterId = req.params.requesterId;

        if (!mongoose.Types.ObjectId.isValid(requesterId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid requester ID"
            });
        }

        const result = await User.updateOne(
            {
                _id: currentUserId,
                followRequests: requesterId
            },
            {
                $pull: { followRequests: requesterId }
            }
        );

        if (result.modifiedCount === 0) {
            return res.status(404).json({
                success: false,
                message: "Follow request not found"
            });
        }

        return res.json({
            success: true,
            message: "Follow request rejected"
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// GET MY FOLLOWING LIST
router.get("/following", async (req, res) => {
    try {
        const user = await User.findById(req.user.userId)
            .populate("following", "name totalXP currentLevel");

        res.json({
            success: true,
            following: user?.following || []
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// DELETE MY OWN COMMUNITY POST - REAL-TIME GLOBAL DELETE
router.delete("/posts/:postId", async (req, res) => {
    try {
        const { postId } = req.params;

        const userId =
            req.user?.userId ||
            req.user?._id ||
            req.user?.id;

        if (!mongoose.Types.ObjectId.isValid(postId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid post ID"
            });
        }

        const post = await Post.findById(postId);

        if (!post) {
            return res.status(404).json({
                success: false,
                message: "Post not found"
            });
        }

        // Only post owner can delete
        if (post.userId.toString() !== userId.toString()) {
            return res.status(403).json({
                success: false,
                message: "You can only delete your own posts"
            });
        }

        // Delete from MongoDB
        await Post.findByIdAndDelete(postId);

        // REAL-TIME EVENT TO ALL CONNECTED USERS
        const io = req.app.get("io");

        if (io) {
            io.emit("postDeleted", {
                postId: postId.toString()
            });
        }

        return res.json({
            success: true,
            message: "Post deleted successfully",
            postId
        });

    } catch (error) {
        console.error("DELETE POST ERROR:", error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


// ADD COMMENT TO COMMUNITY POST
router.post("/posts/:postId/comments", async (req, res) => {

    // CHECK PRIVATE POST ACCESS BEFORE ALLOWING COMMENTS
    const postOwner = await User.findById(post.userId)
        .select("profileVisibility followers acceptedConnections");

    if (!postOwner) {
        return res.status(404).json({
            success: false,
            message: "Post owner not found"
        });
    }

    const isOwner = post.userId.toString() === userId.toString();

    const isFollower = (postOwner.followers || []).some(
        id => id.toString() === userId.toString()
    );

    const isAccepted = (postOwner.acceptedConnections || []).some(
        id => id.toString() === userId.toString()
    );

    if (
        postOwner.profileVisibility === "private" &&
        !isOwner &&
        !isFollower &&
        !isAccepted
    ) {
        return res.status(403).json({
            success: false,
            message: "You cannot comment on this private post"
        });
    }

    try {
        const { postId } = req.params;
        const { text } = req.body;

        const userId =
            req.user?.userId ||
            req.user?._id ||
            req.user?.id;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required"
            });
        }

        if (!mongoose.Types.ObjectId.isValid(postId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid post ID"
            });
        }

        if (!text || !text.trim()) {
            return res.status(400).json({
                success: false,
                message: "Comment cannot be empty"
            });
        }

        const post = await Post.findById(postId);

        if (!post) {
            return res.status(404).json({
                success: false,
                message: "Post not found"
            });
        }

        post.comments.push({
            userId,
            text: text.trim()
        });

        const savedComment = post.comments[post.comments.length - 1];

        await post.save();

        // Notify post owner, but never notify yourself
        if (post.userId.toString() !== userId.toString()) {
            try {
                const sender = await User.findById(userId)
                    .select("name");

                const notification = await Notification.create({
                    recipient: post.userId,
                    sender: userId,
                    type: "comment",
                    postId: post._id,
                    commentId: savedComment._id,
                    message: `${sender?.name || "Someone"} commented on your post`
                });

                // Send real-time notification
                const io = req.app.get("io");

                if (io) {
                    io.to(post.userId.toString()).emit(
                        "newNotification",
                        notification
                    );
                }
            } catch (notificationError) {
                console.error("COMMENT NOTIFICATION ERROR:", notificationError);
            }
        }

        const updatedPost = await Post.findById(postId)
            .populate("comments.userId", "name currentLevel");
        // BROADCAST COMMENT TO ALL CONNECTED USERS
        const io = req.app.get("io");

        if (io) {
            io.emit("postCommented", {
                postId: post._id.toString(),
                comments: updatedPost.comments
            });
        }
        res.status(201).json({
            success: true,
            message: "Comment added successfully",
            comments: updatedPost.comments
        });

    } catch (error) {
        console.error("ADD COMMENT ERROR:", error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// DELETE MY OWN COMMENT
router.delete("/posts/:postId/comments/:commentId", async (req, res) => {
    try {
        const { postId, commentId } = req.params;

        const userId =
            req.user?.userId ||
            req.user?._id ||
            req.user?.id;

        if (
            !mongoose.Types.ObjectId.isValid(postId) ||
            !mongoose.Types.ObjectId.isValid(commentId)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid post or comment ID"
            });
        }

        const post = await Post.findById(postId);

        if (!post) {
            return res.status(404).json({
                success: false,
                message: "Post not found"
            });
        }

        const comment = post.comments.id(commentId);

        if (!comment) {
            return res.status(404).json({
                success: false,
                message: "Comment not found"
            });
        }

        // Only comment owner can delete
        if (comment.userId.toString() !== userId.toString()) {
            return res.status(403).json({
                success: false,
                message: "You can only delete your own comment"
            });
        }

        comment.deleteOne();
        await post.save();

        const updatedPost = await Post.findById(postId)
            .populate("comments.userId", "name currentLevel");

        const io = req.app.get("io");

        // Update comments for all connected users
        if (io) {
            io.emit("postCommented", {
                postId: post._id.toString(),
                comments: updatedPost.comments
            });
        }

        return res.json({
            success: true,
            message: "Comment deleted successfully",
            comments: updatedPost.comments
        });

    } catch (error) {
        console.error("DELETE COMMENT ERROR:", error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
});



// LIKE / UNLIKE COMMUNITY POST
router.post("/posts/:postId/like", async (req, res) => {
    try {
        const { postId } = req.params;

        const userId =
            req.user?.userId ||
            req.user?._id ||
            req.user?.id;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "User authentication failed"
            });
        }

        if (!mongoose.Types.ObjectId.isValid(postId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid post ID"
            });
        }

        const post = await Post.findById(postId);

        if (!post) {
            return res.status(404).json({
                success: false,
                message: "Post not found"
            });
        }

        const alreadyLiked = (post.likes || []).some(
            id => id && id.toString() === userId.toString()
        );

        if (alreadyLiked) {
            post.likes.pull(userId);
        } else {
            post.likes.addToSet(userId);
        }

        await post.save();

        // Create notification only for a NEW like
        // Never notify the post owner about their own like
        if (
            !alreadyLiked &&
            post.userId.toString() !== userId.toString()
        ) {
            try {
                const sender = await User.findById(userId)
                    .select("name");

                const notification = await Notification.create({
                    recipient: post.userId,
                    sender: userId,
                    type: "like",
                    postId: post._id,
                    message: `${sender?.name || "Someone"} liked your post`
                });

                console.log("LIKE NOTIFICATION CREATED:", notification._id);

                const io = req.app.get("io");

                if (io) {
                    io.to(post.userId.toString()).emit(
                        "newNotification",
                        notification
                    );
                }

            } catch (notificationError) {
                console.error(
                    "LIKE NOTIFICATION ERROR:",
                    notificationError
                );
            }
        }

        return res.json({
            success: true,
            liked: !alreadyLiked,
            likesCount: post.likes.length
        });

    } catch (error) {
        console.error("LIKE POST ERROR:", error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


// UPDATE PROFILE PRIVACY
router.patch("/profile/visibility", async (req, res) => {
    try {
        const userId =
            req.user?.userId ||
            req.user?._id ||
            req.user?.id;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required"
            });
        }

        const { profileVisibility } = req.body;

        if (!["public", "private"].includes(profileVisibility)) {
            return res.status(400).json({
                success: false,
                message: "Visibility must be public or private"
            });
        }

        const user = await User.findByIdAndUpdate(
            userId,
            { profileVisibility },
            { new: true, runValidators: true }
        ).select("name profileVisibility");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        res.json({
            success: true,
            message: `Profile is now ${profileVisibility}`,
            profileVisibility: user.profileVisibility
        });

    } catch (error) {
        console.error("PRIVACY UPDATE ERROR:", error);

        res.status(500).json({
            success: false,
            message: "Could not update profile privacy"
        });
    }
});




export default router;
