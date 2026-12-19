"use client";

import { io } from "socket.io-client";
import { useEffect, useMemo, useRef, useState } from "react";
import NotificationNotice from "@/components/NotificationNotice";
import Link from "next/link";

import {
    Users,
    Trophy,
    Search,
    Heart,
    MessageCircle,
    UserPlus,
    UserCheck,
    Flame,
    Zap,
    Star,
    Target,
    TrendingUp,
    Sparkles,
    Medal,
    Filter,
    Trash2,
    ChevronDown,
    ChevronUp,
    Bell,
    FileText
} from "lucide-react";



const API_BASE =
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

const API_ORIGIN = API_BASE.replace(/\/api\/?$/, "");

function getProfileImageUrl(profileImage) {
    if (!profileImage) return "";

    if (profileImage.startsWith("http")) {
        return profileImage;
    }

    return `${API_ORIGIN}${profileImage}`;
}

export default function CommunityPage() {


    const audioContextRef = useRef(null);


    function playNotificationSound() {
        try {
            const audioContext = audioContextRef.current;

            if (!audioContext || audioContext.state !== "running") return;

            const now = audioContext.currentTime;

            function playTone(frequency, startTime, duration) {
                const oscillator = audioContext.createOscillator();
                const gain = audioContext.createGain();

                oscillator.connect(gain);
                gain.connect(audioContext.destination);

                oscillator.type = "triangle";

                oscillator.frequency.setValueAtTime(frequency, startTime);
                oscillator.frequency.exponentialRampToValueAtTime(
                    frequency * 0.7,
                    startTime + duration
                );

                gain.gain.setValueAtTime(0.001, startTime);
                gain.gain.exponentialRampToValueAtTime(
                    0.18,
                    startTime + 0.02
                );
                gain.gain.exponentialRampToValueAtTime(
                    0.001,
                    startTime + duration
                );

                oscillator.start(startTime);
                oscillator.stop(startTime + duration);
            }

            // Unique double notification sound
            playTone(720, now, 0.16);
            playTone(520, now + 0.17, 0.24);

        } catch (error) {
            console.error("Notification sound error:", error);
        }
    }


    function enableNotificationSound() {
        try {
            const AudioContextClass =
                window.AudioContext || window.webkitAudioContext;

            if (!AudioContextClass) return;

            if (!audioContextRef.current) {
                audioContextRef.current = new AudioContextClass();
            }

            if (audioContextRef.current.state !== "running") {
                audioContextRef.current.resume();
            }

        } catch (error) {
            console.error("Audio activation error:", error);
        }
    }

    useEffect(() => {
        const unlockAudio = () => {
            enableNotificationSound();

            window.removeEventListener("click", unlockAudio);
            window.removeEventListener("keydown", unlockAudio);
        };

        window.addEventListener("click", unlockAudio);
        window.addEventListener("keydown", unlockAudio);

        return () => {
            window.removeEventListener("click", unlockAudio);
            window.removeEventListener("keydown", unlockAudio);
        };
    }, []);


    // NOTIFICATIONS
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [notificationOpen, setNotificationOpen] = useState(false);
    const [notificationSettingsOpen, setNotificationSettingsOpen] = useState(false);
    const [notificationNotice, setNotificationNotice] = useState(null);

    const [notificationSettings, setNotificationSettings] = useState({
        sound: true,
        popup: true,
        follow: true,
        like: true,
        comment: true
    });

    const notificationRef = useRef(null);
    const notificationIdsRef = useRef(new Set());

    const [notificationsLoading, setNotificationsLoading] = useState(false);
    const [toastNotification, setToastNotification] = useState(null);

    const [highlightedPostId, setHighlightedPostId] = useState(null);

    // COMMUNITY
    const [activeTab, setActiveTab] = useState("Feed");
    const [search, setSearch] = useState("");
    const [following, setFollowing] = useState([]);
    const [followLoading, setFollowLoading] = useState(null);
    const [communityError, setCommunityError] = useState("");

    const [users, setUsers] = useState([]);
    const [currentUserId, setCurrentUserId] = useState("");

    const [communityStats, setCommunityStats] = useState({
        totalMembers: 0,
        followingCount: 0,
        currentLevel: 1,
        totalXP: 0
    });

    const [leaderboard, setLeaderboard] = useState([]);

    // YOUR GROWTH COMMUNITY
    const [growthCommunity, setGrowthCommunity] = useState([]);
    const [growthCommunityLoading, setGrowthCommunityLoading] = useState(false);

    const [loadingUsers, setLoadingUsers] = useState(true);

    // POSTS
    const [liked, setLiked] = useState([]);
    const [posts, setPosts] = useState([]);
    const [loadingPosts, setLoadingPosts] = useState(true);

    const [newPost, setNewPost] = useState("");
    const [commentInputs, setCommentInputs] = useState({});
    const [expandedComments, setExpandedComments] = useState({});
    const [commentLoading, setCommentLoading] = useState(null);



    // UPDATE NOTIFICATION SETTINGS
    function updateNotificationSetting(key, value) {
        setNotificationSettings(previous => {
            const updated = {
                ...previous,
                [key]: value
            };

            localStorage.setItem(
                "gq_notification_settings",
                JSON.stringify(updated)
            );

            return updated;
        });
    }

    // REFRESH COMMUNITY STATS
    async function refreshCommunityStats() {
        try {
            const token = localStorage.getItem("gq_token");
            if (!token) return;

            const response = await fetch(
                `${process.env.NEXT_PUBLIC_API_URL}/api/community/stats`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const data = await response.json();

            if (response.ok && data.success) {
                setCommunityStats(data.stats);
            }
        } catch (error) {
            console.error("Stats refresh error:", error);
        }
    }

    // LOAD NOTIFICATIONS
    async function loadNotifications() {
        try {
            const token = localStorage.getItem("gq_token");
            if (!token) return;

            setNotificationsLoading(true);

            const response = await fetch(
                "${process.env.NEXT_PUBLIC_API_URL}/api/community/notifications",
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message || "Could not load notifications"
                );
            }

            const loadedNotifications = data.notifications || [];

            notificationIdsRef.current = new Set(
                loadedNotifications.map(item => String(item._id))
            );

            setNotifications(loadedNotifications);
            setUnreadCount(data.unreadCount || 0);

        } catch (error) {
            console.error("NOTIFICATIONS ERROR:", error);
        } finally {
            setNotificationsLoading(false);
        }
    }

    // MARK ONE NOTIFICATION AS READ
    async function markNotificationRead(notificationId) {
        try {
            const token = localStorage.getItem("gq_token");
            if (!token) return;

            const response = await fetch(
                `${process.env.NEXT_PUBLIC_API_URL}/api/community/notifications/${notificationId}/read`,
                {
                    method: "PATCH",
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message || "Could not mark notification as read"
                );
            }

            setNotifications(previous =>
                previous.map(item =>
                    item._id === notificationId
                        ? { ...item, isRead: true }
                        : item
                )
            );

            setUnreadCount(previous => Math.max(0, previous - 1));

        } catch (error) {
            console.error("MARK READ ERROR:", error);
        }
    }


    // OPEN EXACT POST FROM NOTIFICATION

    // OPEN EXACT POST FROM NOTIFICATION

    // OPEN EXACT POST FROM NOTIFICATION


    async function handleNotificationClick(notification) {
        try {
            if (!notification.isRead) {
                await markNotificationRead(notification._id);
            }

            setNotificationOpen(false);
            setNotificationSettingsOpen(false);


            // FOLLOW NOTIFICATION: REQUEST OR NORMAL FOLLOW
            if (notification.type === "follow") {
                const message = (notification.message || "").toLowerCase();

                // Follow request opens Requests tab
                if (message.includes("follow request")) {
                    window.location.href = "/community/follow?tab=requests";
                    return;
                }

                // Normal follow opens sender profile
                const senderId =
                    typeof notification.sender === "object"
                        ? notification.sender?._id
                        : notification.sender;

                if (!senderId) {
                    setNotificationNotice({
                        title: "Profile Unavailable",
                        message: "This user's profile could not be found."
                    });
                    return;
                }

                window.location.href = `/community/profile/${senderId}`;
                return;
            }


            const postId =
                typeof notification.postId === "object"
                    ? notification.postId?._id
                    : notification.postId;

            if (!postId) {
                setHighlightedPostId(null);

                setNotificationNotice({
                    title: "Post Unavailable",
                    message: "This post has been deleted or is no longer available."
                });
                return;
            }

            const targetId = String(postId);
            const token = localStorage.getItem("gq_token");

            if (!token) {
                throw new Error("Please login again.");
            }

            // FETCH LATEST POSTS FROM DATABASE
            const response = await fetch(
                "${process.env.NEXT_PUBLIC_API_URL}/api/community/posts",
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    },
                    cache: "no-store"
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Could not verify post.");
            }

            // CHECK POST EXISTS
            const latestPost = (data.posts || []).find(
                post => String(post._id) === targetId
            );

            if (!latestPost) {
                setHighlightedPostId(null);

                setNotificationNotice({
                    title: "Post Unavailable",
                    message: "This post has been deleted or is no longer available."
                });
                return;
            }

            // CHECK COMMENT EXISTS
            if (notification.type === "comment") {
                const commentId =
                    typeof notification.commentId === "object"
                        ? notification.commentId?._id
                        : notification.commentId;

                if (!commentId) {
                    setHighlightedPostId(null);

                    setNotificationNotice({
                        title: "Older Notification",
                        message: "This notification is from an older activity and its comment details are unavailable."
                    });
                    return;
                }

                const commentExists = (latestPost.comments || []).some(
                    comment => String(comment._id) === String(commentId)
                );

                if (!commentExists) {
                    setHighlightedPostId(null);

                    setNotificationNotice({
                        title: "Comment Unavailable",
                        message: "This comment has been deleted by its author."
                    });
                    return;
                }
            }

            // POST AND COMMENT EXIST
            setActiveTab("Feed");

            if (notification.type === "comment") {
                setExpandedComments(previous => ({
                    ...previous,
                    [targetId]: true
                }));
            }

            setHighlightedPostId(targetId);

            setTimeout(() => {
                const element = document.getElementById(
                    `community-post-${targetId}`
                );

                if (element) {
                    element.scrollIntoView({
                        behavior: "smooth",
                        block: "center"
                    });
                }
            }, 700);

            setTimeout(() => {
                setHighlightedPostId(current =>
                    current === targetId ? null : current
                );
            }, 3000);

        } catch (error) {
            console.error("Notification click error:", error);

            setNotificationNotice({
                title: "Something Went Wrong",
                message: error.message || "Please try again."
            });
        }
    }
    // MARK ALL NOTIFICATIONS AS READ
    async function markAllNotificationsRead() {
        try {
            const token = localStorage.getItem("gq_token");
            if (!token) return;

            const response = await fetch(
                "${process.env.NEXT_PUBLIC_API_URL}/api/community/notifications/read-all",
                {
                    method: "PATCH",
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message || "Could not mark all as read"
                );
            }

            setNotifications(previous =>
                previous.map(item => ({
                    ...item,
                    isRead: true
                }))
            );

            setUnreadCount(0);

        } catch (error) {
            console.error("MARK ALL READ ERROR:", error);
        }
    }

    // LOAD YOUR GROWTH COMMUNITY
    async function loadGrowthCommunity() {
        try {
            setGrowthCommunityLoading(true);
            setCommunityError("");

            const token = localStorage.getItem("gq_token");

            if (!token) {
                throw new Error("Please login first.");
            }

            const response = await fetch(
                "${process.env.NEXT_PUBLIC_API_URL}/api/community/growth-community",
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    },
                    cache: "no-store"
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message || "Could not load Growth Community"
                );
            }

            setGrowthCommunity(data.learners || []);

        } catch (error) {
            console.error("GROWTH COMMUNITY ERROR:", error);
            setCommunityError(error.message);
        } finally {
            setGrowthCommunityLoading(false);
        }
    }

    useEffect(() => {
        if (activeTab === "Your Growth Community") {
            loadGrowthCommunity();
        }
    }, [activeTab]);

    // LOAD COMMUNITY DATA
    async function loadCommunityData() {
        try {
            setLoadingUsers(true);

            const token = localStorage.getItem("gq_token");

            if (!token) {
                throw new Error("Please login first.");
            }

            const headers = {
                Authorization: `Bearer ${token}`
            };

            const meResponse = await fetch(
                "${process.env.NEXT_PUBLIC_API_URL}/api/auth/me",
                { headers }
            );

            const meData = await meResponse.json();

            if (!meResponse.ok || !meData.success) {
                throw new Error(meData.message || "Could not load profile");
            }

            const currentUser = meData.user || meData;
            setCurrentUserId(currentUser._id || currentUser.id || "");

            const [
                usersResponse,
                leaderboardResponse,
                statsResponse
            ] = await Promise.all([
                fetch(
                    `${process.env.NEXT_PUBLIC_API_URL}/api/community/users`
                ),
                fetch("${process.env.NEXT_PUBLIC_API_URL}/api/community/leaderboard", { headers }),
                fetch("${process.env.NEXT_PUBLIC_API_URL}/api/community/stats", { headers })
            ]);

            const usersData = await usersResponse.json();
            const leaderboardData = await leaderboardResponse.json();
            const statsData = await statsResponse.json();

            if (!usersResponse.ok || !usersData.success) {
                throw new Error(usersData.message || "Could not load users");
            }

            if (!leaderboardResponse.ok || !leaderboardData.success) {
                throw new Error(
                    leaderboardData.message || "Could not load leaderboard"
                );
            }

            if (!statsResponse.ok || !statsData.success) {
                throw new Error(
                    statsData.message || "Could not load community stats"
                );
            }

            setUsers(usersData.users || []);
            setLeaderboard(leaderboardData.leaderboard || []);
            setCommunityStats(statsData.stats || {
                totalMembers: 0,
                followingCount: 0,
                currentLevel: 1,
                totalXP: 0
            });

            // LOAD FOLLOWING LIST
            const followingResponse = await fetch(
                "${process.env.NEXT_PUBLIC_API_URL}/api/community/following",
                { headers }
            );

            const followingData = await followingResponse.json();

            if (!followingResponse.ok || !followingData.success) {
                throw new Error("Could not load following list");
            }

            setFollowing(
                (followingData.following || []).map(user => user._id)
            );

            // LOAD POSTS
            const postsResponse = await fetch(
                "${process.env.NEXT_PUBLIC_API_URL}/api/community/posts",
                { headers }
            );

            const postsData = await postsResponse.json();

            if (!postsResponse.ok || !postsData.success) {
                throw new Error(postsData.message || "Could not load posts");
            }

            setPosts(
                (postsData.posts || []).map(post => ({
                    id: post._id,
                    userId: post.userId?._id,
                    name: post.userId?.name || "Unknown User",
                    profileImage: post.userId?.profileImage || "",
                    username: "",
                    level: post.userId?.currentLevel || 1,
                    time: post.createdAt
                        ? new Date(post.createdAt).toLocaleString()
                        : "",
                    text: post.content || "",
                    achievement: "Community Update",
                    likes: post.likes?.length || 0,
                    likedByMe: post.likedByMe || false,
                    comments: post.comments?.length || 0,
                    commentsList: post.comments || []
                }))
            );

        } catch (error) {
            console.error("Community error:", error);
            setCommunityError(error.message || "Could not load community");
        } finally {
            setLoadingUsers(false);
            setLoadingPosts(false);
        }
    }

    // REAL-TIME NOTIFICATIONS
    useEffect(() => {
        const token = localStorage.getItem("gq_token");

        if (!token) return;

        loadCommunityData();
        loadNotifications();

        const socket = io("${process.env.NEXT_PUBLIC_API_URL}", {
            auth: { token }
        });

        socket.on("connect", () => {
            console.log("GrowthQuest Real-Time Connected:", socket.id);
        });

        socket.on("newNotification", notification => {
            const notificationId = String(notification._id);

            if (notificationIdsRef.current.has(notificationId)) {
                return;
            }

            notificationIdsRef.current.add(notificationId);

            setNotifications(previous => [
                notification,
                ...previous
            ].slice(0, 50));

            setUnreadCount(previous => previous + 1);

            const settings = JSON.parse(
                localStorage.getItem("gq_notification_settings") || "{}"
            );

            const enabled = {
                sound: true,
                popup: true,
                follow: true,
                like: true,
                comment: true,
                ...settings
            };

            if (enabled.popup) {
                setToastNotification(notification);
            }

            if (enabled.sound) {
                playNotificationSound();
            }
        });



        // ✅ NEW LISTENER: POST REAL-TIME FEED MEIN DIKHANE KE LIYE
        socket.on("postCreated", (incomingPost) => {
            const formattedPost = {
                id: incomingPost._id,
                userId: incomingPost.userId?._id || incomingPost.userId,
                name: incomingPost.userId?.name || "Unknown User",
                profileImage: incomingPost.userId?.profileImage || "",
                level: incomingPost.userId?.currentLevel || 1,
                time: incomingPost.createdAt
                    ? new Date(incomingPost.createdAt).toLocaleString()
                    : "Just now",
                text: incomingPost.content || "",
                achievement: "Community Update",
                likes: incomingPost.likes?.length || 0,
                likedByMe: false,
                comments: incomingPost.comments?.length || 0,
                commentsList: incomingPost.comments || [],
            };

            setPosts((prev) => {
                const alreadyExists = prev.some(
                    (p) => String(p.id) === String(formattedPost.id)
                );

                if (alreadyExists) return prev;

                return [formattedPost, ...prev];
            });
        });
        // REAL-TIME COMMENTS FOR ALL USERS
        socket.on("postCommented", (data) => {
            setPosts((previous) =>
                previous.map((post) =>
                    String(post.id) === String(data.postId)
                        ? {
                            ...post,
                            comments: data.comments.length,
                            commentsList: data.comments
                        }
                        : post
                )
            );
        });

        // REAL-TIME POST DELETE FOR ALL USERS
        socket.on("postDeleted", (data) => {
            const deletedPostId = String(
                typeof data === "object" ? data.postId : data
            );

            console.log("Post deleted globally:", deletedPostId);

            setPosts(previous =>
                previous.filter(
                    post => String(post.id) !== deletedPostId
                )
            );
        });

        socket.on("connect_error", error => {
            console.error("Socket connection error:", error.message);
        });

        return () => {
            socket.disconnect();
        };
    }, []);

    // CLOSE NOTIFICATION WHEN CLICKING OUTSIDE
    useEffect(() => {
        function handleOutsideClick(event) {
            if (
                notificationRef.current &&
                !notificationRef.current.contains(event.target)
            ) {
                setNotificationOpen(false);
            }
        }

        document.addEventListener("mousedown", handleOutsideClick);

        return () => {
            document.removeEventListener("mousedown", handleOutsideClick);
        };
    }, []);

    // AUTO HIDE NOTIFICATION POPUP
    useEffect(() => {
        if (!toastNotification) return;

        const timer = setTimeout(() => {
            setToastNotification(null);
        }, 5000);

        return () => clearTimeout(timer);
    }, [toastNotification]);

    // FILTER USERS
    const filteredUsers = useMemo(() => {
        const searchText = search.toLowerCase();

        return users.filter(user => {
            const searchableText = [
                user.name || "",
                user.username || "",
                user.skill || ""
            ].join(" ").toLowerCase();

            return searchableText.includes(searchText);
        });
    }, [users, search]);

    // FOLLOW / UNFOLLOW
    async function toggleFollow(userId) {
        const token = localStorage.getItem("gq_token");

        if (!token || followLoading) return;

        const isFollowing = following.includes(userId);

        try {
            setFollowLoading(userId);
            setCommunityError("");

            const response = await fetch(
                `${process.env.NEXT_PUBLIC_API_URL}/api/community/follow/${userId}`,
                {
                    method: isFollowing ? "DELETE" : "POST",
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Follow action failed");
            }

            setFollowing(previous =>
                isFollowing
                    ? previous.filter(id => id !== userId)
                    : [...previous, userId]
            );

            await refreshCommunityStats();

        } catch (error) {
            setCommunityError(error.message);
        } finally {
            setFollowLoading(null);
        }
    }

    // LIKE / UNLIKE POST
    async function toggleLike(id) {
        const token = localStorage.getItem("gq_token");

        if (!token) {
            setCommunityError("Please login first.");
            return;
        }

        try {
            setCommunityError("");

            const response = await fetch(
                `${process.env.NEXT_PUBLIC_API_URL}/api/community/posts/${id}/like`,
                {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Like action failed");
            }

            setPosts(previous =>
                previous.map(post =>
                    post.id === id
                        ? {
                            ...post,
                            likes: data.likesCount,
                            likedByMe: data.liked
                        }
                        : post
                )
            );

        } catch (error) {
            setCommunityError(error.message);
        }
    }

    // CREATE POST WITHOUT PAGE RELOAD
    async function publishPost() {
        const content = newPost.trim();

        if (!content) return;

        const token = localStorage.getItem("gq_token");

        if (!token) {
            setCommunityError("Please login first.");
            return;
        }

        try {
            setCommunityError("");

            const response = await fetch(
                "${process.env.NEXT_PUBLIC_API_URL}/api/community/posts",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        content
                    })
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success || !data.post) {
                throw new Error(
                    data.message || "Could not publish post"
                );
            }

            const post = data.post;

            const formattedPost = {
                id: post._id,
                userId: post.userId?._id || post.userId,
                name: post.userId?.name || "You",
                profileImage: post.userId?.profileImage || "",
                username: "",
                level: post.userId?.currentLevel || communityStats.currentLevel || 1,
                time: "Just now",
                text: post.content,
                achievement: "Community Update",
                likes: post.likes?.length || 0,
                likedByMe: false,
                comments: post.comments?.length || 0,
                commentsList: post.comments || []
            };

            // INSTANTLY ADD NEW POST TO FEED
            setPosts(previous => [
                formattedPost,
                ...previous
            ]);

            // CLEAR COMPOSER
            setNewPost("");

            // SHOW FEED
            setActiveTab("Feed");

        } catch (error) {
            console.error("CREATE POST ERROR:", error);
            setCommunityError(error.message);
        }
    }

    // SUBMIT COMMENT
    async function submitComment(postId) {
        const text = (commentInputs[postId] || "").trim();

        if (!text) return;

        const token = localStorage.getItem("gq_token");

        if (!token) {
            setCommunityError("Please login first.");
            return;
        }

        try {
            setCommentLoading(postId);
            setCommunityError("");

            const response = await fetch(
                `${process.env.NEXT_PUBLIC_API_URL}/api/community/posts/${postId}/comments`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({ text })
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Could not add comment");
            }

            setPosts(previous =>
                previous.map(post =>
                    post.id === postId
                        ? {
                            ...post,
                            comments: data.comments.length,
                            commentsList: data.comments
                        }
                        : post
                )
            );

            setCommentInputs(previous => ({
                ...previous,
                [postId]: ""
            }));

        } catch (error) {
            setCommunityError(error.message);
        } finally {
            setCommentLoading(null);
        }
    }

    // DELETE MY OWN COMMENT
    async function deleteComment(postId, commentId) {
        const token = localStorage.getItem("gq_token");

        if (!token) {
            setCommunityError("Please login first.");
            return;
        }

        const confirmed = window.confirm(
            "Are you sure you want to delete this comment?"
        );

        if (!confirmed) return;

        try {
            setCommunityError("");

            const response = await fetch(
                `${process.env.NEXT_PUBLIC_API_URL}/api/community/posts/${postId}/comments/${commentId}`,
                {
                    method: "DELETE",
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Could not delete comment");
            }

            setPosts(previous =>
                previous.map(post =>
                    String(post.id) === String(postId)
                        ? {
                            ...post,
                            comments: data.comments.length,
                            commentsList: data.comments
                        }
                        : post
                )
            );

        } catch (error) {
            setCommunityError(error.message);
        }
    }
    // DELETE POST
    async function deletePost(postId) {
        const token = localStorage.getItem("gq_token");

        if (!token) {
            setCommunityError("Please login first.");
            return;
        }

        const confirmed = window.confirm(
            "Are you sure you want to delete this post?"
        );

        if (!confirmed) return;

        try {
            setCommunityError("");

            const response = await fetch(
                `${process.env.NEXT_PUBLIC_API_URL}/api/community/posts/${postId}`,
                {
                    method: "DELETE",
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Could not delete post");
            }

            setPosts(previous =>
                previous.filter(post => post.id !== postId)
            );

        } catch (error) {
            setCommunityError(error.message);
        }
    }

    const tabs = [
        "Feed",
        "Leaderboard",
        "Discover",
        "Your Growth Community"
    ];

    return (
        <div className="min-h-screen bg-[#09090f] text-white">

            {/* REAL-TIME NOTIFICATION TOAST */}
            {toastNotification && (
                <div className="fixed right-5 top-5 z-[100] w-[340px] max-w-[90vw] animate-in slide-in-from-right duration-300">
                    <div className="flex items-start gap-3 rounded-2xl border border-violet-500/30 bg-[#171622] p-4 shadow-2xl shadow-violet-900/30">

                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-500/20 text-violet-300">
                            {toastNotification.type === "like" ? (
                                <Heart size={20} />
                            ) : toastNotification.type === "comment" ? (
                                <MessageCircle size={20} />
                            ) : (
                                <UserPlus size={20} />
                            )}
                        </div>

                        <div className="min-w-0 flex-1">
                            <p className="text-sm font-bold text-white">
                                New Notification!
                            </p>
                            <p className="mt-1 text-xs leading-5 text-zinc-300">
                                {toastNotification.message}
                            </p>
                            <p className="mt-2 text-[10px] text-violet-300">
                                Just now · GrowthQuest
                            </p>
                        </div>

                        <button
                            onClick={() => setToastNotification(null)}
                            className="text-zinc-500 hover:text-white"
                            aria-label="Close notification"
                        >
                            ✕
                        </button>
                    </div>
                </div>
            )}

            <NotificationNotice
                notice={notificationNotice}
                onClose={() => setNotificationNotice(null)}
            />

            <main className="mx-auto min-h-screen w-full max-w-7xl space-y-7 p-5 md:p-8">

                {/* HEADER */}
                <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <p className="mb-2 text-xs font-bold uppercase tracking-widest text-violet-300">
                            GROW TOGETHER
                        </p>
                        <h1 className="text-3xl font-bold md:text-4xl">
                            Community <span className="text-violet-400">Hub</span>
                        </h1>
                        <p className="mt-2 text-sm text-zinc-400">
                            Connect, learn and grow with other learners.
                        </p>
                    </div>

                    <div className="flex items-center gap-3">

                        {/* NOTIFICATION BELL */}
                        <div className="relative" ref={notificationRef}>

                            {/* NOTIFICATION BELL */}
                            <div className="relative" ref={notificationRef}>
                                <button
                                    onClick={() => {
                                        enableNotificationSound();
                                        const nextState = !notificationOpen;
                                        setNotificationOpen(nextState);

                                        if (nextState) {
                                            loadNotifications();
                                        }
                                    }}
                                    className="relative flex h-12 w-12 items-center justify-center rounded-xl border border-violet-500/20 bg-violet-500/10 text-violet-300 transition hover:bg-violet-500/20"
                                    aria-label="Notifications"
                                >
                                    <Bell size={21} />

                                    {unreadCount > 0 && (
                                        <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                                            {unreadCount > 99 ? "99+" : unreadCount}
                                        </span>
                                    )}
                                </button>

                                {/* Aapka existing NOTIFICATION DROPDOWN yahin rehne do */}
                            </div>


                            {/* NOTIFICATION DROPDOWN */}
                            {notificationOpen && (
                                <div className="absolute right-0 top-14 z-50 w-[320px] max-w-[90vw] rounded-2xl border border-white/10 bg-[#171622] p-4 shadow-2xl">

                                    <div className="mb-4 flex items-center justify-between">
                                        <h3 className="font-bold text-white">
                                            Notifications
                                        </h3>

                                        <div className="flex items-center gap-3">
                                            <button
                                                onClick={() =>
                                                    setNotificationSettingsOpen(previous => !previous)
                                                }
                                                className="text-xs font-semibold text-violet-300 hover:text-violet-200"
                                            >
                                                {notificationSettingsOpen ? "Back" : "Settings"}
                                            </button>

                                            <button
                                                onClick={() => {
                                                    setNotificationOpen(false);
                                                    setNotificationSettingsOpen(false);
                                                }}
                                                className="text-xs text-zinc-400 hover:text-white"
                                            >
                                                Close
                                            </button>
                                        </div>
                                    </div>

                                    {unreadCount > 0 && (
                                        <button
                                            onClick={markAllNotificationsRead}
                                            className="mb-3 text-xs font-semibold text-violet-300 hover:text-violet-200"
                                        >
                                            Mark all as read
                                        </button>
                                    )}

                                    {/* NOTIFICATION SETTINGS */}
                                    {notificationSettingsOpen && (
                                        <div className="space-y-4 py-3">
                                            <h4 className="font-semibold text-violet-300">
                                                Notification Preferences
                                            </h4>

                                            {[
                                                {
                                                    label: "Notification Sound",
                                                    description: "Play sound when notification arrives",
                                                    key: "sound",
                                                    value: notificationSettings.sound
                                                },
                                                {
                                                    label: "Popup Notifications",
                                                    description: "Show instant notification popup",
                                                    key: "popup",
                                                    value: notificationSettings.popup
                                                },
                                                {
                                                    label: "Follow Notifications",
                                                    description: "Get notified when someone follows you",
                                                    key: "follow",
                                                    value: notificationSettings.follow
                                                },
                                                {
                                                    label: "Like Notifications",
                                                    description: "Get notified when someone likes your post",
                                                    key: "like",
                                                    value: notificationSettings.like
                                                },
                                                {
                                                    label: "Comment Notifications",
                                                    description: "Get notified when someone comments",
                                                    key: "comment",
                                                    value: notificationSettings.comment
                                                }
                                            ].map(setting => (
                                                <div
                                                    key={setting.label}
                                                    className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3"
                                                >
                                                    <div>
                                                        <p className="text-sm font-semibold text-white">
                                                            {setting.label}
                                                        </p>
                                                        <p className="mt-1 text-xs text-zinc-400">
                                                            {setting.description}
                                                        </p>
                                                    </div>

                                                    <button
                                                        onClick={() =>
                                                            updateNotificationSetting(
                                                                setting.key,
                                                                !setting.value
                                                            )
                                                        }
                                                        className={`h-6 w-11 shrink-0 rounded-full p-1 transition ${setting.value
                                                            ? "bg-violet-600"
                                                            : "bg-zinc-600"
                                                            }`}
                                                        aria-label={`Toggle ${setting.label}`}
                                                    >
                                                        <span
                                                            className={`block h-4 w-4 rounded-full bg-white transition ${setting.value
                                                                ? "translate-x-5"
                                                                : "translate-x-0"
                                                                }`}
                                                        />
                                                    </button>
                                                </div>
                                            ))}

                                            <p className="text-xs text-zinc-500">
                                                Your notification preferences are saved automatically.
                                            </p>
                                        </div>
                                    )}

                                    {/* NOTIFICATION LIST */}
                                    {!notificationSettingsOpen && (
                                        <div className="max-h-[350px] space-y-2 overflow-y-auto">

                                            {notificationsLoading ? (
                                                <p className="py-5 text-center text-sm text-zinc-400">
                                                    Loading notifications...
                                                </p>
                                            ) : notifications.length === 0 ? (
                                                <p className="py-6 text-center text-sm text-zinc-400">
                                                    No notifications yet 🔔
                                                </p>
                                            ) : (
                                                notifications.map(notification => (
                                                    <button
                                                        key={notification._id}
                                                        onClick={() => handleNotificationClick(notification)}
                                                        className={`w-full rounded-xl border p-3 text-left transition ${notification.isRead
                                                            ? "border-white/5 bg-white/[0.02]"
                                                            : "border-violet-500/20 bg-violet-500/10"
                                                            }`}
                                                    >
                                                        <div className="flex items-start gap-3">
                                                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-violet-500/20 text-violet-300">
                                                                {notification.type === "like" ? (
                                                                    <Heart size={16} />
                                                                ) : notification.type === "comment" ? (
                                                                    <MessageCircle size={16} />
                                                                ) : notification.type === "post" ? (
                                                                    <FileText size={16} />
                                                                ) : (
                                                                    <UserPlus size={16} />
                                                                )}
                                                            </div>

                                                            <div className="min-w-0 flex-1">
                                                                <p className="text-xs leading-5 text-zinc-200">
                                                                    {notification.message}
                                                                </p>

                                                                <p className="mt-1 text-[10px] text-zinc-500">
                                                                    {notification.createdAt
                                                                        ? new Date(notification.createdAt).toLocaleString()
                                                                        : ""}
                                                                </p>
                                                            </div>

                                                            {!notification.isRead && (
                                                                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-violet-400" />
                                                            )}
                                                        </div>
                                                    </button>
                                                ))
                                            )}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                            <Link
                                href="/community/follow"
                                className="flex items-center gap-2 rounded-xl border border-violet-500/30 bg-violet-500/10 px-4 py-3 text-sm font-semibold text-violet-300 transition hover:bg-violet-500/20"
                            >
                                <Users size={18} />
                                Follow & Connections
                            </Link>

                            <button
                                onClick={() => setActiveTab("Your Growth Community")}
                                className="flex items-center gap-2 rounded-xl border border-violet-500/20 bg-violet-500/10 px-4 py-3 text-sm text-violet-300 transition hover:bg-violet-500/20"
                            >
                                <Users size={18} />
                                Your Growth Community
                            </button>
                        </div>
                    </div>
                </section>

                {/* COMMUNITY STATS */}
                <section className="grid grid-cols-2 gap-4 xl:grid-cols-4">
                    {[
                        {
                            label: "Community Members",
                            value: (communityStats.totalMembers || 0).toLocaleString(),
                            icon: Users,
                            color: "text-violet-300"
                        },
                        {
                            label: "Following",
                            value: following.length,
                            icon: UserCheck,
                            color: "text-cyan-300"
                        },
                        {
                            label: "Your Level",
                            value: `Level ${communityStats.currentLevel || 1}`,
                            icon: Star,
                            color: "text-yellow-300"
                        },
                        {
                            label: "Your XP",
                            value: `${communityStats.totalXP || 0} XP`,
                            icon: Zap,
                            color: "text-emerald-300"
                        }
                    ].map((item, index) => {
                        const Icon = item.icon;

                        return (
                            <div
                                key={index}
                                className="rounded-2xl border border-white/10 bg-[#171622] p-5"
                            >
                                <div className="mb-4 flex justify-between">
                                    <span className="text-sm text-zinc-400">
                                        {item.label}
                                    </span>
                                    <Icon size={20} className={item.color} />
                                </div>

                                <p className="text-2xl font-bold">
                                    {item.value}
                                </p>
                            </div>
                        );
                    })}
                </section>

                {/* MAIN LAYOUT */}
                {communityError && (
                    <p className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
                        {communityError}
                    </p>
                )}

                <section className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_320px]">

                    <div className="space-y-6">

                        {/* TABS */}
                        <div className="flex shrink-0 flex-wrap gap-2 rounded-2xl border border-white/10 bg-[#171622] p-2">
                            {tabs.map(tab => (
                                <button
                                    key={tab}
                                    onClick={() => setActiveTab(tab)}
                                    className={`flex-1 rounded-xl px-4 py-3 text-sm font-semibold transition ${activeTab === tab
                                        ? "bg-violet-600 text-white"
                                        : "text-zinc-400 hover:bg-white/5"
                                        }`}
                                >
                                    {tab}
                                </button>
                            ))}
                        </div>

                        {/* FEED */}
                        {activeTab === "Feed" && (
                            <div className="space-y-5">
                                {/* CREATE POST */}
                                <div className="rounded-2xl border border-white/10 bg-[#171622] p-5">
                                    <h2 className="mb-4 font-bold">
                                        Share Your Progress
                                    </h2>

                                    <textarea
                                        value={newPost}
                                        onChange={e => setNewPost(e.target.value)}
                                        placeholder="What did you learn today?"
                                        rows={3}
                                        className="w-full resize-none rounded-xl border border-white/10 bg-[#0d0c16] p-4 text-sm outline-none placeholder:text-zinc-600 focus:border-violet-500"
                                    />

                                    <div className="mt-3 flex justify-end">
                                        <button
                                            onClick={publishPost}
                                            disabled={!newPost.trim()}
                                            className="rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-40"
                                        >
                                            Share Update
                                        </button>
                                    </div>
                                </div>

                                {/* POSTS */}
                                <div className="max-h-[calc(100vh-420px)] min-h-[250px] overflow-y-auto overscroll-contain space-y-5 pr-2">
                                    <div className="space-y-5">
                                        {loadingPosts ? (
                                            <div className="rounded-2xl border border-white/10 bg-[#171622] p-8 text-center text-sm text-zinc-400">
                                                Loading posts...
                                            </div>
                                        ) : posts.length === 0 ? (
                                            <div className="shrink-0 rounded-2xl border border-white/10 bg-[#171622] p-5">
                                                No posts yet. Share your progress!
                                            </div>
                                        ) : (
                                            [...new Map(posts.map(post => [String(post.id), post])).values()].map(post => (
                                                <article
                                                    key={post.id}
                                                    id={`community-post-${post.id}`}
                                                    className={`rounded-2xl border bg-[#171622] p-5 transition-all duration-500 ${highlightedPostId === String(post.id)
                                                        ? "border-purple-400 ring-2 ring-purple-500 shadow-[0_0_25px_rgba(168,85,247,0.45)]"
                                                        : "border-white/10"
                                                        }`}
                                                >


                                                    <div className="flex items-center gap-3">
                                                        {/* SINGLE PROFILE AVATAR */}
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                window.location.href = `/community/profile/${post.userId}`;
                                                            }}
                                                            className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-violet-600/20 font-bold text-violet-300 transition hover:ring-2 hover:ring-violet-400"
                                                            title={`View ${post.name}'s profile`}
                                                        >
                                                            {post.profileImage ? (
                                                                <img
                                                                    src={getProfileImageUrl(post.profileImage)}
                                                                    alt={post.name || "User"}
                                                                    className="h-full w-full rounded-full object-cover"
                                                                />
                                                            ) : (
                                                                (post.name || "U").charAt(0).toUpperCase()
                                                            )}
                                                        </button>

                                                        {/* USER DETAILS */}
                                                        <div className="min-w-0 flex-1">
                                                            <p className="text-sm font-bold text-white">
                                                                {post.name}
                                                            </p>

                                                            <p className="text-xs text-zinc-500">
                                                                Level {post.level} · {post.time}
                                                            </p>
                                                        </div>

                                                        <div className="flex items-center gap-3">
                                                            {String(post.userId) === String(currentUserId) && (
                                                                <button
                                                                    onClick={() => deletePost(post.id)}
                                                                    className="rounded-lg p-2 text-red-400 transition hover:bg-red-500/10 hover:text-red-300"
                                                                    title="Delete your post"
                                                                >
                                                                    <Trash2 size={18} />
                                                                </button>
                                                            )}

                                                            <Sparkles size={19} className="text-violet-300" />
                                                        </div>
                                                    </div>

                                                    <p className="my-5 text-sm leading-7 text-zinc-300">
                                                        {post.text}
                                                    </p>

                                                    <div className="mb-4 inline-flex items-center gap-2 rounded-lg border border-violet-500/20 bg-violet-500/10 px-3 py-2 text-xs text-violet-300">
                                                        <Trophy size={14} />
                                                        {post.achievement}
                                                    </div>

                                                    <div className="border-t border-white/5 pt-4">

                                                        {/* LIKE AND COMMENT COUNTS */}
                                                        <div className="flex items-center gap-6">
                                                            <button
                                                                onClick={() => toggleLike(post.id)}
                                                                className={`flex items-center gap-2 text-sm ${post.likedByMe
                                                                    ? "text-pink-400"
                                                                    : "text-zinc-400 hover:text-pink-400"
                                                                    }`}
                                                            >
                                                                <Heart
                                                                    size={17}
                                                                    fill={post.likedByMe ? "currentColor" : "none"}
                                                                />
                                                                {post.likes}
                                                            </button>

                                                            <button
                                                                onClick={() =>
                                                                    setExpandedComments(previous => ({
                                                                        ...previous,
                                                                        [post.id]: !previous[post.id]
                                                                    }))
                                                                }
                                                                className="flex items-center gap-2 text-sm text-zinc-400 hover:text-violet-300"
                                                            >
                                                                <MessageCircle size={17} />
                                                                {post.comments}

                                                                {expandedComments[post.id] ? (
                                                                    <ChevronUp size={16} />
                                                                ) : (
                                                                    <ChevronDown size={16} />
                                                                )}
                                                            </button>
                                                        </div>


                                                        {/* COMMENTS */}
                                                        {expandedComments[post.id] && (
                                                            <div className="mt-4">

                                                                {post.commentsList?.length > 0 ? (
                                                                    <>
                                                                        <div className="mb-2 flex items-center justify-between">
                                                                            <p className="text-xs font-semibold text-zinc-400">
                                                                                Comments ({post.commentsList.length})
                                                                            </p>

                                                                            {post.commentsList.length > 2 && (
                                                                                <button
                                                                                    onClick={() => {
                                                                                        const container = document.getElementById(
                                                                                            `comments-scroll-${post.id}`
                                                                                        );

                                                                                        if (container) {
                                                                                            container.scrollTo({
                                                                                                top: container.scrollHeight,
                                                                                                behavior: "smooth"
                                                                                            });
                                                                                        }
                                                                                    }}
                                                                                    className="flex items-center gap-1 rounded-lg bg-violet-600/15 px-3 py-1.5 text-xs text-violet-300 hover:bg-violet-600/30"
                                                                                    title="Scroll to latest comments"
                                                                                >
                                                                                    More comments
                                                                                    <ChevronDown size={15} />
                                                                                </button>
                                                                            )}
                                                                        </div>

                                                                        <div
                                                                            id={`comments-scroll-${post.id}`}
                                                                            className="max-h-[180px] space-y-3 overflow-y-auto overscroll-contain pr-2"
                                                                        >
                                                                            {post.commentsList.map((comment, index) => (
                                                                                <div
                                                                                    key={comment._id || index}
                                                                                    className="rounded-xl border border-white/5 bg-white/[0.025] p-3"
                                                                                >
                                                                                    <div className="flex items-center justify-between gap-2">

                                                                                        <p className="text-xs font-bold text-violet-300">
                                                                                            {comment.userId?.name || "Community Member"}
                                                                                        </p>

                                                                                        {String(
                                                                                            comment.userId?._id || comment.userId
                                                                                        ) === String(currentUserId) && (
                                                                                                <button
                                                                                                    onClick={() =>
                                                                                                        deleteComment(post.id, comment._id)
                                                                                                    }
                                                                                                    className="text-xs text-red-400 hover:text-red-300"
                                                                                                    title="Delete your comment"
                                                                                                >
                                                                                                    <Trash2 size={15} />
                                                                                                </button>
                                                                                            )}
                                                                                    </div>

                                                                                    <p className="mt-1 text-sm text-zinc-300">
                                                                                        {comment.text}
                                                                                    </p>

                                                                                    <p className="mt-1 text-[10px] text-zinc-500">
                                                                                        {comment.createdAt
                                                                                            ? new Date(comment.createdAt).toLocaleString()
                                                                                            : ""}
                                                                                    </p>
                                                                                </div>
                                                                            ))}
                                                                        </div>
                                                                    </>
                                                                ) : (
                                                                    <p className="text-xs text-zinc-500">
                                                                        No comments yet. Be the first to comment!
                                                                    </p>
                                                                )}
                                                            </div>
                                                        )}

                                                        {/* COMMENT INPUT */}
                                                        <div className="mt-4 flex gap-2">
                                                            <input
                                                                type="text"
                                                                value={commentInputs[post.id] || ""}
                                                                onChange={e =>
                                                                    setCommentInputs(previous => ({
                                                                        ...previous,
                                                                        [post.id]: e.target.value
                                                                    }))
                                                                }
                                                                placeholder="Write a comment..."
                                                                className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#0d0c16] px-4 py-3 text-sm outline-none focus:border-violet-500"
                                                            />

                                                            <button
                                                                onClick={() => submitComment(post.id)}
                                                                disabled={
                                                                    !commentInputs[post.id]?.trim() ||
                                                                    commentLoading === post.id
                                                                }
                                                                className="rounded-xl bg-violet-600 px-4 py-3 text-xs font-semibold hover:bg-violet-500 disabled:opacity-40"
                                                            >
                                                                {commentLoading === post.id
                                                                    ? "Sending..."
                                                                    : "Comment"}
                                                            </button>
                                                        </div>
                                                    </div>
                                                </article>
                                            ))
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* LEADERBOARD */}
                        {activeTab === "Leaderboard" && (
                            <div className="rounded-2xl border border-white/10 bg-[#171622] p-5">
                                <div className="mb-6 flex items-center gap-3">
                                    <Trophy className="text-yellow-300" size={24} />
                                    <div>
                                        <h2 className="font-bold">Top Learners</h2>
                                        <p className="text-xs text-zinc-500">
                                            Community XP rankings
                                        </p>
                                    </div>
                                </div>


                                {leaderboard.map((user, index) => {
                                    const userId = user.id || user._id;

                                    return (

                                        <Link
                                            key={userId || index}
                                            href={`/community/profile/${userId}`}
                                            className="mb-3 flex cursor-pointer items-center gap-4 rounded-xl border border-white/5 bg-white/[0.025] p-4 transition-all hover:border-violet-500/40 hover:bg-violet-500/10"
                                            title={`View ${user.name}'s profile`}
                                        >
                                            <div className={`flex h-9 w-9 items-center justify-center rounded-xl font-bold ${user.rank === 1
                                                ? "bg-yellow-500/20 text-yellow-300"
                                                : "bg-white/5 text-zinc-400"
                                                }`}>
                                                {user.rank || index + 1}
                                            </div>

                                            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-violet-600/20 font-bold text-violet-300">
                                                {user.profileImage ? (
                                                    <img
                                                        src={getProfileImageUrl(user.profileImage)}
                                                        alt={user.name || "User"}
                                                        className="h-full w-full rounded-full object-cover"
                                                    />
                                                ) : (
                                                    (user.name || "U").charAt(0).toUpperCase()
                                                )}
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <p className="cursor-pointer text-sm font-bold hover:text-violet-300">
                                                    {user.name}
                                                </p>
                                                <p className="text-xs text-zinc-500">
                                                    Level {user.level}
                                                </p>
                                            </div>

                                            <p className="text-sm font-bold text-violet-300">
                                                {(user.xp || 0).toLocaleString()} XP
                                            </p>
                                        </Link>
                                    );
                                })}

                            </div>
                        )}

                        {/* DISCOVER */}
                        {activeTab === "Discover" && (
                            <div className="space-y-4">
                                <div className="relative">
                                    <Search
                                        className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500"
                                        size={18}
                                    />
                                    <input
                                        value={search}
                                        onChange={e => setSearch(e.target.value)}
                                        placeholder="Search learners or skills..."
                                        className="w-full rounded-xl border border-white/10 bg-[#171622] py-4 pl-12 pr-4 text-sm outline-none focus:border-violet-500"
                                    />
                                </div>

                                {filteredUsers.map(user => (
                                    <div
                                        key={user.id || user._id}
                                        className="flex flex-wrap items-center gap-4 rounded-2xl border border-white/10 bg-[#171622] p-5"
                                    >
                                        <Link
                                            href={`/community/profile/${user.id || user._id}`}
                                            className="flex min-w-0 flex-1 items-center gap-3 rounded-lg hover:bg-white/5"
                                        >
                                            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-violet-600/20 text-lg font-bold text-violet-300">
                                                {user.profileImage ? (
                                                    <img
                                                        src={getProfileImageUrl(user.profileImage)}
                                                        alt={user.name}
                                                        className="h-full w-full rounded-full object-cover"
                                                    />
                                                ) : (
                                                    (user.name || "U").charAt(0)
                                                )}
                                            </div>


                                        </Link>

                                        <div className="min-w-0 flex-1">
                                            <p className="font-bold">{user.name}</p>
                                            <p className="text-xs text-zinc-500">
                                                {user.username}
                                            </p>
                                            <p className="mt-2 text-xs text-violet-300">
                                                {user.skill}
                                            </p>
                                            <p className="mt-1 text-xs text-zinc-500">
                                                Level {user.level} · {user.xp} XP · {user.streak} day streak
                                            </p>
                                        </div>

                                        <button
                                            onClick={() => toggleFollow(user.id || user._id)}
                                            disabled={followLoading === (user.id || user._id)}
                                            className={`flex items-center gap-2 rounded-xl px-4 py-3 text-xs font-semibold disabled:opacity-50 ${following.includes(user.id || user._id)
                                                ? "border border-white/10 bg-white/5 text-zinc-300"
                                                : "bg-violet-600 text-white hover:bg-violet-500"
                                                }`}
                                        >
                                            {following.includes(user.id || user._id)
                                                ? <UserCheck size={15} />
                                                : <UserPlus size={15} />
                                            }

                                            {followLoading === (user.id || user._id)
                                                ? "Please wait..."
                                                : following.includes(user.id || user._id)
                                                    ? "Following"
                                                    : "Follow"
                                            }
                                        </button>
                                    </div>
                                ))}

                                {filteredUsers.length === 0 && (
                                    <p className="py-10 text-center text-sm text-zinc-500">
                                        No learners found.
                                    </p>
                                )}
                            </div>
                        )}

                        {/* YOUR GROWTH COMMUNITY */}
                        {activeTab === "Your Growth Community" && (
                            <div className="space-y-5">

                                <div className="rounded-2xl border border-violet-500/20 bg-gradient-to-br from-[#211644] to-[#17142d] p-6">
                                    <h2 className="text-2xl font-bold">
                                        Your Growth Community 🌱
                                    </h2>

                                    <p className="mt-2 text-sm text-zinc-400">
                                        Track the learning journey and achievements of your connected learners.
                                    </p>

                                    <p className="mt-4 text-sm text-violet-300">
                                        {growthCommunity.length} Connected Learners
                                    </p>
                                </div>

                                {growthCommunityLoading ? (
                                    <div className="rounded-2xl border border-white/10 bg-[#171622] p-8 text-center text-zinc-400">
                                        Loading your growth community...
                                    </div>
                                ) : growthCommunity.length === 0 ? (
                                    <div className="rounded-2xl border border-white/10 bg-[#171622] p-8 text-center">
                                        <Users size={35} className="mx-auto mb-3 text-violet-300" />

                                        <h3 className="font-bold">
                                            Your community is waiting!
                                        </h3>

                                        <p className="mt-2 text-sm text-zinc-400">
                                            Follow learners or accept connection requests to see their growth journey here.
                                        </p>

                                        <Link
                                            href="/community/follow"
                                            className="mt-5 inline-flex rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold hover:bg-violet-500"
                                        >
                                            Find Connections
                                        </Link>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

                                        {growthCommunity.map(learner => (
                                            <div
                                                key={learner.id}
                                                className="rounded-2xl border border-white/10 bg-[#171622] p-5 transition hover:border-violet-500/40"
                                            >
                                                <Link
                                                    href={`/community/profile/${learner.id}`}
                                                    className="flex items-center gap-3"
                                                >
                                                    <div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-full bg-violet-600/20 text-lg font-bold text-violet-300">
                                                        {learner.profileImage ? (
                                                            <img
                                                                src={getProfileImageUrl(learner.profileImage)}
                                                                alt={learner.name}
                                                                className="h-full w-full rounded-full object-cover"
                                                            />
                                                        ) : (
                                                            (learner.name || "U").charAt(0)
                                                        )}
                                                    </div>

                                                    <div>
                                                        <h3 className="font-bold text-white hover:text-violet-300">
                                                            {learner.name}
                                                        </h3>

                                                        <p className="text-xs text-zinc-400">
                                                            Level {learner.level}
                                                        </p>
                                                    </div>
                                                </Link>

                                                <div className="mt-5 grid grid-cols-2 gap-3">

                                                    <div className="rounded-xl bg-white/[0.04] p-3">
                                                        <p className="text-xs text-zinc-400">Total XP</p>
                                                        <p className="mt-1 font-bold text-violet-300">
                                                            {learner.xp} XP
                                                        </p>
                                                    </div>

                                                    <div className="rounded-xl bg-white/[0.04] p-3">
                                                        <p className="text-xs text-zinc-400">Streak</p>
                                                        <p className="mt-1 font-bold text-orange-300">
                                                            🔥 {learner.streak} Days
                                                        </p>
                                                    </div>

                                                    <div className="rounded-xl bg-white/[0.04] p-3">
                                                        <p className="text-xs text-zinc-400">Goals</p>
                                                        <p className="mt-1 font-bold text-emerald-300">
                                                            {learner.completedGoals}/{learner.totalGoals}
                                                        </p>
                                                    </div>

                                                    <div className="rounded-xl bg-white/[0.04] p-3">
                                                        <p className="text-xs text-zinc-400">Tasks</p>
                                                        <p className="mt-1 font-bold text-cyan-300">
                                                            {learner.completedTasks}/{learner.totalTasks}
                                                        </p>
                                                    </div>

                                                </div>

                                                {/* ACTIVE GOALS */}
                                                <div className="mt-5">
                                                    <h4 className="mb-3 flex items-center gap-2 text-sm font-bold text-violet-300">
                                                        🎯 Active Goals
                                                    </h4>

                                                    {learner.activeGoals?.length > 0 ? (
                                                        <div className="space-y-3">
                                                            {learner.activeGoals.map(goal => (
                                                                <div
                                                                    key={goal.id}
                                                                    className="rounded-xl bg-white/[0.04] p-3"
                                                                >
                                                                    <div className="mb-2 flex justify-between gap-2">
                                                                        <span className="text-sm text-zinc-200">
                                                                            {goal.title}
                                                                        </span>

                                                                        <span className="text-xs text-violet-300">
                                                                            {goal.progress}%
                                                                        </span>
                                                                    </div>

                                                                    <div className="h-2 overflow-hidden rounded-full bg-white/10">
                                                                        <div
                                                                            className="h-full rounded-full bg-violet-500"
                                                                            style={{
                                                                                width: `${goal.progress}%`
                                                                            }}
                                                                        />
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        <p className="text-xs text-zinc-500">
                                                            No active goals.
                                                        </p>
                                                    )}
                                                </div>

                                                {/* RECENT MILESTONES */}
                                                <div className="mt-5">
                                                    <h4 className="mb-3 flex items-center gap-2 text-sm font-bold text-yellow-300">
                                                        🏆 Recent Milestones
                                                    </h4>

                                                    {learner.recentAchievements?.length > 0 ? (
                                                        <div className="space-y-2">
                                                            {learner.recentAchievements.map(item => (
                                                                <div
                                                                    key={item.id}
                                                                    className="flex items-center gap-3 rounded-xl bg-white/[0.04] p-3"
                                                                >
                                                                    <span className="text-xl">
                                                                        {item.icon || "🏆"}
                                                                    </span>

                                                                    <div className="min-w-0">
                                                                        <p className="truncate text-sm font-medium text-white">
                                                                            {item.title}
                                                                        </p>

                                                                        <p className="truncate text-xs text-zinc-500">
                                                                            Goal: {item.goalTitle}
                                                                        </p>
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        <p className="text-xs text-zinc-500">
                                                            No recent milestones yet.
                                                        </p>
                                                    )}
                                                </div>

                                                <div className="mt-5">
                                                    <div className="mb-2 flex justify-between text-xs">
                                                        <span className="text-zinc-400">
                                                            Learning Progress
                                                        </span>

                                                        <span className="font-bold text-violet-300">
                                                            {learner.progress}%
                                                        </span>
                                                    </div>

                                                    <div className="h-2 overflow-hidden rounded-full bg-white/10">
                                                        <div
                                                            className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-all"
                                                            style={{
                                                                width: `${learner.progress}%`
                                                            }}
                                                        />
                                                    </div>
                                                </div>

                                            </div>
                                        ))}

                                    </div>
                                )}
                            </div>
                        )}

                    </div>

                    {/* RIGHT SIDEBAR */}
                    <aside className="space-y-5">

                        <div className="rounded-2xl border border-violet-500/20 bg-gradient-to-br from-[#211644] to-[#17142d] p-5">
                            <div className="mb-4 flex items-center gap-2 text-violet-300">
                                <TrendingUp size={19} />
                                <h3 className="font-bold">
                                    Your Community Journey
                                </h3>
                            </div>

                            <p className="text-3xl font-bold">
                                {following.length}
                            </p>
                            <p className="mt-1 text-xs text-zinc-400">
                                Learners you follow
                            </p>

                            <div className="mt-5 h-2 overflow-hidden rounded-full bg-white/10">
                                <div
                                    className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-all"
                                    style={{
                                        width: `${Math.min(following.length * 20, 100)}%`
                                    }}
                                />
                            </div>
                        </div>

                        <div className="rounded-2xl border border-white/10 bg-[#171622] p-5">
                            <h3 className="mb-4 flex items-center gap-2 font-bold">
                                <Flame size={18} className="text-orange-400" />
                                Suggested Learners
                            </h3>

                            {loadingUsers ? (
                                <p className="text-sm text-zinc-400">
                                    Loading learners...
                                </p>
                            ) : users.length === 0 ? (
                                <p className="text-sm text-zinc-400">
                                    No other learners registered yet.
                                </p>
                            ) : (
                                users.slice(0, 3).map(user => {
                                    const userId = user.id || user._id;

                                    return (
                                        <div
                                            key={userId}
                                            className="mb-4 flex items-center gap-3"
                                        ><Link
                                            href={`/community/profile/${userId}`}
                                            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full bg-violet-600/20 text-sm font-bold text-violet-300 hover:bg-violet-600/40"
                                            title={`View ${user.name}'s profile`}
                                        >
                                                {user.profileImage ? (
                                                    <img
                                                        src={getProfileImageUrl(user.profileImage)}
                                                        alt={user.name}
                                                        className="h-full w-full rounded-full object-cover"
                                                    />
                                                ) : (
                                                    (user.name || "U").charAt(0)
                                                )}
                                            </Link>

                                            <div className="min-w-0 flex-1">
                                                <Link
                                                    href={`/community/profile/${userId}`}
                                                    className="truncate cursor-pointer text-xs font-semibold text-white hover:text-violet-300 hover:underline"
                                                >
                                                    {user.name}
                                                </Link>
                                                <p className="text-[10px] text-zinc-500">
                                                    Level {user.level}
                                                </p>
                                            </div>

                                            <button
                                                onClick={() => toggleFollow(userId)}
                                                disabled={followLoading === userId}
                                                className="text-violet-300 hover:text-violet-200 disabled:opacity-50"
                                                aria-label={`Follow ${user.name}`}
                                            >
                                                {following.includes(userId)
                                                    ? <UserCheck size={18} />
                                                    : <UserPlus size={18} />
                                                }
                                            </button>
                                        </div>
                                    );
                                })
                            )}

                            <button
                                onClick={() => setActiveTab("Discover")}
                                className="mt-2 w-full rounded-xl border border-white/10 py-3 text-xs font-semibold text-zinc-300 hover:bg-white/5"
                            >
                                Discover learners
                            </button>
                        </div>

                        <div className="rounded-2xl border border-white/10 bg-[#171622] p-5">
                            <div className="mb-3 flex items-center gap-2">
                                <Target size={18} className="text-emerald-300" />
                                <h3 className="font-bold">Community Goals</h3>
                            </div>

                            <p className="text-sm leading-6 text-zinc-400">
                                Learn together, celebrate milestones and inspire each other to keep growing.
                            </p>
                        </div>
                    </aside>
                </section>

                <p className="border-t border-white/10 py-5 text-center text-xs text-zinc-600">
                    GrowthQuest Community · Grow Together, Level Up Together.
                </p>

            </main>
        </div >
    );
}