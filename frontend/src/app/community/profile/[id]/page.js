
"use client";

import { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
    ArrowLeft,
    User,
    Trophy,
    Zap,
    Flame,
    Users,
    MessageCircle,
    Lock,
    UserPlus,
    UserCheck,
    Clock,
    ArrowUp,
    ChevronDown,
} from "lucide-react";


const API_BASE_URL = (
    process.env.NEXT_PUBLIC_API_URL ||
    "https://growthquest-backend.onrender.com"
).replace(/\/+$/, "");

const API_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, "");

const API = `${API_ORIGIN}/api/community`;


const getProfileImageUrl = (image) => {
    if (!image) return null;

    if (image.startsWith("http://") || image.startsWith("https://")) {
        return image;
    }

    return `${API_ORIGIN}${image.startsWith("/") ? "" : "/"}${image}`;
};

function CommunityUserProfileContent() {
    const params = useParams();
    const userId = params.id;

    const [profile, setProfile] = useState(null);
    const [posts, setPosts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [actionLoading, setActionLoading] = useState(false);
    const [actionMessage, setActionMessage] = useState("");

    const [isNearBottom, setIsNearBottom] = useState(false);

    useEffect(() => {
        const checkScrollPosition = () => {
            const atBottom =
                window.innerHeight + window.scrollY >=
                document.documentElement.scrollHeight - 100;

            setIsNearBottom(atBottom);
        };

        window.addEventListener("scroll", checkScrollPosition);
        checkScrollPosition();

        return () => {
            window.removeEventListener("scroll", checkScrollPosition);
        };
    }, []);

    async function loadProfile() {
        try {
            setLoading(true);
            setError("");

            const token = localStorage.getItem("gq_token");

            if (!token) {
                throw new Error("Please login first.");
            }

            const response = await fetch(
                `${API}/users/${userId}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    },
                    cache: "no-store"
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Could not load profile.");
            }

            setProfile(data.profile);
            setPosts(data.posts || []);

        } catch (err) {
            console.error("PROFILE ERROR:", err);
            setError(err.message || "Something went wrong.");
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        if (userId) loadProfile();
    }, [userId]);

    function handleProfileScroll() {
        if (isNearBottom) {
            window.scrollTo({
                top: 0,
                behavior: "smooth"
            });
            return;
        }

        const profilePosts = document.querySelectorAll(
            "[data-profile-post]"
        );

        const nextPost = Array.from(profilePosts).find((post) => {
            return post.getBoundingClientRect().top > 120;
        });

        if (nextPost) {
            nextPost.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });
        } else {
            window.scrollTo({
                top: document.documentElement.scrollHeight,
                behavior: "smooth"
            });
        }
    }

    async function handleFollow() {
        try {
            setActionLoading(true);
            setActionMessage("");

            const token = localStorage.getItem("gq_token");

            const response = await fetch(
                `${API}/follow/${userId}`,
                {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Follow action failed.");
            }

            setActionMessage(data.message || "Follow updated successfully.");
            setTimeout(() => {
                setActionMessage("");
            }, 3000);

            await loadProfile();

        } catch (err) {
            setActionMessage(err.message);
        } finally {
            setActionLoading(false);
        }
    }

    async function handleUnfollow() {
        if (!window.confirm("Are you sure you want to unfollow this user?")) {
            return;
        }

        try {
            setActionLoading(true);
            setActionMessage("");

            const token = localStorage.getItem("gq_token");

            const response = await fetch(
                `${API}/follow/${userId}`,
                {
                    method: "DELETE",
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Could not unfollow user.");
            }

            setActionMessage("You unfollowed this user.");
            await loadProfile();

        } catch (err) {
            setActionMessage(err.message);
        } finally {
            setActionLoading(false);
        }
    }

    if (loading) {
        return (
            <div className="min-h-screen bg-[#09090f] flex items-center justify-center text-violet-300">
                Loading profile...
            </div>
        );
    }

    async function handleVisibilityToggle() {
        try {
            setActionLoading(true);
            setActionMessage("");

            const token = localStorage.getItem("gq_token");

            const newVisibility =
                profile.profileVisibility === "private"
                    ? "public"
                    : "private";

            const response = await fetch(
                `${API}/profile/visibility`,
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        profileVisibility: newVisibility
                    })
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Could not update privacy.");
            }

            setActionMessage(data.message);
            await loadProfile();

        } catch (err) {
            setActionMessage(err.message);
        } finally {
            setActionLoading(false);
        }
    }

    if (error || !profile) {
        return (
            <div className="min-h-screen bg-[#09090f] p-8 text-center text-white">
                <p className="text-red-400">
                    {error || "Profile not found."}
                </p>

                <Link
                    href="/community"
                    className="mt-5 inline-flex items-center gap-2 text-violet-300"
                >
                    <ArrowLeft size={18} />
                    Back to Community
                </Link>
            </div>
        );
    }

    const isOwner = profile.isOwner;
    const isPrivate = profile.profileVisibility === "private";
    const canViewPosts = profile.canViewPosts;
    const isFollowing = profile.isFollowing;
    const requestPending = profile.requestPending;

    return (
        <main className="min-h-screen bg-[#09090f] p-5 text-white md:p-8">
            <div className="mx-auto max-w-5xl space-y-6">

                <Link
                    href="/community"
                    className="inline-flex items-center gap-2 text-sm text-violet-300 hover:text-violet-200"
                >
                    <ArrowLeft size={18} />
                    Back to Community
                </Link>

                {/* PROFILE HEADER */}
                <section className="rounded-2xl border border-violet-500/20 bg-[#171622] p-6 md:p-8">

                    <div className="flex flex-wrap items-center justify-between gap-5">

                        <div className="flex items-center gap-5">
                            <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl bg-violet-600/20 text-violet-300">
                                {getProfileImageUrl(
                                    profile.profilePicture ||
                                    profile.profileImage ||
                                    profile.avatar
                                ) ? (
                                    <img
                                        src={getProfileImageUrl(
                                            profile.profilePicture ||
                                            profile.profileImage ||
                                            profile.avatar
                                        )}
                                        alt={profile.name || "Profile"}
                                        className="h-full w-full object-cover"
                                    />
                                ) : (
                                    <User size={40} />
                                )}
                            </div>

                            <div>
                                <h1 className="text-2xl font-bold">
                                    {profile.name}
                                </h1>

                                <p className="mt-2 text-sm text-zinc-400">
                                    GrowthQuest Community Member
                                </p>

                                <p className="mt-1 flex items-center gap-2 text-xs text-violet-300">
                                    {isPrivate ? (
                                        <>
                                            <Lock size={14} />
                                            Private Account
                                        </>
                                    ) : (
                                        <>
                                            <Users size={14} />
                                            Public Account
                                        </>
                                    )}
                                </p>
                            </div>
                        </div>

                        {/* FOLLOW BUTTON */}

                        {/* PRIVACY SETTINGS - PROFILE OWNER ONLY */}
                        {isOwner && (
                            <button
                                onClick={handleVisibilityToggle}
                                disabled={actionLoading}
                                className="rounded-xl border border-violet-500/30 bg-violet-500/10 px-5 py-3 text-sm font-semibold text-violet-300 hover:bg-violet-500/20 disabled:opacity-50"
                            >
                                {actionLoading
                                    ? "Please wait..."
                                    : isPrivate
                                        ? "Make Profile Public"
                                        : "Make Profile Private"}
                            </button>
                        )}

                        {!isOwner && (
                            <div className="flex flex-col gap-2">
                                {isFollowing ? (
                                    <button
                                        onClick={handleUnfollow}
                                        disabled={actionLoading}
                                        className="flex items-center justify-center gap-2 rounded-xl border border-violet-500/30 bg-violet-500/10 px-5 py-3 text-sm font-semibold text-violet-300 hover:bg-violet-500/20 disabled:opacity-50"
                                    >
                                        <UserCheck size={17} />
                                        {actionLoading ? "Please wait..." : "Following"}
                                    </button>
                                ) : requestPending ? (
                                    <button
                                        disabled
                                        className="flex items-center justify-center gap-2 rounded-xl border border-yellow-500/30 bg-yellow-500/10 px-5 py-3 text-sm font-semibold text-yellow-300"
                                    >
                                        <Clock size={17} />
                                        Requested
                                    </button>
                                ) : (
                                    <button
                                        onClick={handleFollow}
                                        disabled={actionLoading}
                                        className="flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-50"
                                    >
                                        <UserPlus size={17} />
                                        {actionLoading ? "Please wait..." : "Follow"}
                                    </button>
                                )}
                            </div>
                        )}
                    </div>

                    {actionMessage && (
                        <p className="mt-4 rounded-xl border border-violet-500/20 bg-violet-500/10 p-3 text-sm text-violet-300">
                            {actionMessage}
                        </p>
                    )}

                    {/* PROFILE STATS */}
                    <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3">

                        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                            <Users className="mb-2 text-cyan-300" />
                            <p className="text-xl font-bold">
                                {profile.followersCount || 0}
                            </p>
                            <p className="text-xs text-zinc-400">
                                Followers
                            </p>
                        </div>

                        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                            <UserCheck className="mb-2 text-violet-300" />
                            <p className="text-xl font-bold">
                                {profile.followingCount || 0}
                            </p>
                            <p className="text-xs text-zinc-400">
                                Following
                            </p>
                        </div>

                        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                            <MessageCircle className="mb-2 text-green-300" />
                            <p className="text-xl font-bold">
                                {profile.postCount || 0}
                            </p>
                            <p className="text-xs text-zinc-400">
                                Total Posts
                            </p>
                        </div>
                    </div>

                    {/* PRIVATE PROFILE MESSAGE */}
                    {!canViewPosts && (
                        <div className="mt-6 rounded-2xl border border-violet-500/20 bg-violet-500/10 p-8 text-center">
                            <Lock
                                size={40}
                                className="mx-auto mb-4 text-violet-300"
                            />

                            <h2 className="text-xl font-bold">
                                This Account is Private
                            </h2>

                            <p className="mt-2 text-sm text-zinc-400">
                                Follow this account to see their posts and community activity.
                            </p>

                            {requestPending && (
                                <p className="mt-4 text-sm font-semibold text-yellow-300">
                                    Your follow request is waiting for approval.
                                </p>
                            )}
                        </div>
                    )}
                </section>

                {/* USER DETAILS - ONLY WHEN POSTS ARE VISIBLE */}
                {canViewPosts && (
                    <>
                        <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                            <div className="rounded-xl border border-white/10 bg-[#171622] p-4">
                                <Trophy className="mb-2 text-yellow-300" />
                                <p className="text-xl font-bold">
                                    Level {profile.currentLevel || 1}
                                </p>
                                <p className="text-xs text-zinc-400">
                                    Current Level
                                </p>
                            </div>

                            <div className="rounded-xl border border-white/10 bg-[#171622] p-4">
                                <Zap className="mb-2 text-violet-300" />
                                <p className="text-xl font-bold">
                                    {profile.totalXP || 0} XP
                                </p>
                                <p className="text-xs text-zinc-400">
                                    Total Experience
                                </p>
                            </div>

                            <div className="rounded-xl border border-white/10 bg-[#171622] p-4">
                                <Flame className="mb-2 text-orange-300" />
                                <p className="text-xl font-bold">
                                    {profile.streak || 0}
                                </p>
                                <p className="text-xs text-zinc-400">
                                    Day Streak
                                </p>
                            </div>
                        </section>

                        {/* USER POSTS */}
                        <section className="space-y-4">
                            <h2 className="text-xl font-bold">
                                Community Posts
                            </h2>

                            {posts.length === 0 ? (
                                <div className="rounded-2xl border border-white/10 bg-[#171622] p-8 text-center text-zinc-400">
                                    This user has not shared any posts yet.
                                </div>
                            ) : (
                                posts.map(post => (
                                    <article
                                        key={post._id}
                                        data-profile-post
                                        className="scroll-mt-6 rounded-2xl border border-white/10 bg-[#171622] p-5"
                                    >
                                        <p className="text-sm leading-7 text-zinc-200">
                                            {post.content}
                                        </p>

                                        <div className="mt-4 flex items-center gap-5 border-t border-white/10 pt-4 text-xs text-zinc-400">
                                            <span>
                                                {post.createdAt
                                                    ? new Date(post.createdAt).toLocaleString()
                                                    : ""}
                                            </span>

                                            <span className="flex items-center gap-1">
                                                <MessageCircle size={14} />
                                                {post.comments?.length || 0} Comments
                                            </span>
                                        </div>
                                    </article>
                                ))
                            )}
                        </section>
                    </>
                )}
            </div>
            {/* FLOATING PROFILE SCROLL BUTTON */}
            <button
                type="button"
                onClick={handleProfileScroll}
                title={isNearBottom ? "Back to top" : "Scroll to next post"}
                aria-label={isNearBottom ? "Back to top" : "Scroll to next post"}
                style={{
                    position: "fixed",
                    right: "25px",
                    bottom: "25px",
                    zIndex: 99999
                }}
                className="flex h-14 w-14 items-center justify-center rounded-full border border-violet-300/40 bg-violet-600 text-white shadow-2xl transition-all hover:scale-110 hover:bg-violet-500"
            >
                {isNearBottom ? (
                    <ArrowUp size={25} />
                ) : (
                    <ChevronDown size={25} />
                )}
            </button>

        </main >
    );
}

export default function CommunityUserProfile() {
    return (
        <Suspense
            fallback={
                <div className="min-h-screen bg-[#09090f] flex items-center justify-center text-violet-300">
                    Loading profile...
                </div>
            }
        >
            <CommunityUserProfileContent />
        </Suspense>
    );
}
