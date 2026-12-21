
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
    Users,
    UserPlus,
    UserCheck,
    Clock,
    Check,
    X,
    ArrowLeft,
    Search
} from "lucide-react";


const API_BASE = (
    process.env.NEXT_PUBLIC_API_URL ||
    "https://growthquest-backend.onrender.com"
).replace(/\/+$/, "");

const API_ORIGIN = API_BASE.replace(/\/api\/?$/i, "");

const API = `${API_ORIGIN}/api/community`;

function getProfileImageUrl(profileImage) {
    if (!profileImage) return "";

    if (profileImage.startsWith("http")) {
        return profileImage;
    }

    return `${API_ORIGIN}${profileImage}`;
}

export default function FollowPage() {
    const [activeTab, setActiveTab] = useState("followers");
    const [followers, setFollowers] = useState([]);
    const [following, setFollowing] = useState([]);
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState("");
    const [error, setError] = useState("");
    const [search, setSearch] = useState("");

    const getHeaders = () => ({
        Authorization: `Bearer ${localStorage.getItem("gq_token")}`
    });

    function getUserId(user) {
        return user._id || user.id;
    }

    async function loadConnections() {
        try {
            setLoading(true);
            setError("");

            const token = localStorage.getItem("gq_token");

            if (!token) {
                throw new Error("Please login first.");
            }

            const headers = getHeaders();

            const [followersRes, followingRes, requestsRes] =
                await Promise.all([
                    fetch(`${API}/followers`, { headers }),
                    fetch(`${API}/following`, { headers }),
                    fetch(`${API}/follow-requests`, { headers })
                ]);

            const [followersData, followingData, requestsData] =
                await Promise.all([
                    followersRes.json(),
                    followingRes.json(),
                    requestsRes.json()
                ]);

            if (!followersRes.ok || !followersData.success) {
                throw new Error(
                    followersData.message || "Could not load followers"
                );
            }

            if (!followingRes.ok || !followingData.success) {
                throw new Error(
                    followingData.message || "Could not load following"
                );
            }

            if (!requestsRes.ok || !requestsData.success) {
                throw new Error(
                    requestsData.message || "Could not load follow requests"
                );
            }

            setFollowers(followersData.followers || []);
            setFollowing(followingData.following || []);
            setRequests(requestsData.requests || []);

        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        const params = new URLSearchParams(window.location.search);

        if (params.get("tab") === "requests") {
            setActiveTab("requests");
        }

        loadConnections();
    }, []);

    async function removeFollowing(userId) {
        if (!window.confirm("Unfollow this user?")) return;

        try {
            setActionLoading(userId);
            setError("");

            const response = await fetch(`${API}/follow/${userId}`, {
                method: "DELETE",
                headers: getHeaders()
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Could not unfollow user");
            }

            setFollowing(prev =>
                prev.filter(user => getUserId(user) !== userId)
            );

        } catch (err) {
            setError(err.message);
            await loadConnections();
        } finally {
            setActionLoading("");
        }
    }

    async function respondToRequest(userId, action) {
        try {
            setActionLoading(userId);
            setError("");

            const response = await fetch(
                `${API}/follow-requests/${userId}/${action}`,
                {
                    method: "PATCH",
                    headers: getHeaders()
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Request action failed");
            }

            const acceptedUser = requests.find(
                user => getUserId(user) === userId
            );

            setRequests(prev =>
                prev.filter(user => getUserId(user) !== userId)
            );

            if (action === "accept" && acceptedUser) {
                setFollowers(prev => {
                    const alreadyExists = prev.some(
                        user => getUserId(user) === userId
                    );

                    return alreadyExists ? prev : [...prev, acceptedUser];
                });
            }

        } catch (err) {
            setError(err.message);
            await loadConnections();
        } finally {
            setActionLoading("");
        }
    }

    const currentList =
        activeTab === "followers"
            ? followers
            : activeTab === "following"
                ? following
                : requests;

    const filteredList = currentList.filter(user =>
        (user.name || "")
            .toLowerCase()
            .includes(search.toLowerCase())
    );

    function UserCard({ user }) {
        const userId = getUserId(user);
        const busy = actionLoading === userId;

        return (
            <div className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#171622] p-4 sm:flex-row sm:items-center sm:justify-between">

                <Link
                    href={`/community/profile/${userId}`}
                    className="flex min-w-0 items-center gap-3"
                >
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-violet-500/20 text-lg font-bold text-violet-300">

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

                    <div className="min-w-0">
                        <p className="truncate font-semibold text-white">
                            {user.name || "Community Member"}
                        </p>

                        <p className="text-sm text-zinc-400">
                            View profile
                        </p>
                    </div>
                </Link>

                {activeTab === "following" && (
                    <button
                        onClick={() => removeFollowing(userId)}
                        disabled={busy}
                        className="rounded-xl border border-red-500/30 px-4 py-2 text-sm font-semibold text-red-300 transition hover:bg-red-500/10 disabled:opacity-50"
                    >
                        {busy ? "Please wait..." : "Unfollow"}
                    </button>
                )}

                {activeTab === "requests" && (
                    <div className="flex gap-2">

                        <button
                            onClick={() => respondToRequest(userId, "accept")}
                            disabled={busy}
                            className="flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-50"
                        >
                            <Check size={16} />
                            Accept
                        </button>

                        <button
                            onClick={() => respondToRequest(userId, "reject")}
                            disabled={busy}
                            className="flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2 text-sm text-zinc-300 hover:bg-white/5 disabled:opacity-50"
                        >
                            <X size={16} />
                            Reject
                        </button>

                    </div>
                )}

            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#09090f] p-5 text-white md:p-8">

            <main className="mx-auto max-w-5xl space-y-7">

                <Link
                    href="/community"
                    className="inline-flex items-center gap-2 text-sm text-violet-300 hover:text-violet-200"
                >
                    <ArrowLeft size={18} />
                    Back to Community
                </Link>

                <section>
                    <p className="mb-2 text-xs font-bold uppercase tracking-widest text-violet-300">
                        GROW TOGETHER
                    </p>

                    <h1 className="text-3xl font-bold md:text-4xl">
                        Follow & <span className="text-violet-400">Connections</span>
                    </h1>

                    <p className="mt-2 text-sm text-zinc-400">
                        Manage your followers, following and requests.
                    </p>
                </section>

                <section className="grid grid-cols-3 gap-3">

                    <div className="rounded-2xl border border-white/10 bg-[#171622] p-4">
                        <Users className="mb-3 text-violet-300" />
                        <p className="text-2xl font-bold">{followers.length}</p>
                        <p className="text-xs text-zinc-400">Followers</p>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-[#171622] p-4">
                        <UserCheck className="mb-3 text-cyan-300" />
                        <p className="text-2xl font-bold">{following.length}</p>
                        <p className="text-xs text-zinc-400">Following</p>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-[#171622] p-4">
                        <Clock className="mb-3 text-yellow-300" />
                        <p className="text-2xl font-bold">{requests.length}</p>
                        <p className="text-xs text-zinc-400">Requests</p>
                    </div>

                </section>

                <section className="flex flex-wrap gap-2">

                    {[
                        { id: "followers", label: "Followers", icon: Users },
                        { id: "following", label: "Following", icon: UserCheck },
                        { id: "requests", label: "Requests", icon: UserPlus }
                    ].map(tab => {
                        const Icon = tab.icon;

                        return (
                            <button
                                key={tab.id}
                                onClick={() => {
                                    setActiveTab(tab.id);
                                    setSearch("");
                                }}
                                className={`flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition ${activeTab === tab.id
                                    ? "bg-violet-600 text-white"
                                    : "border border-white/10 bg-[#171622] text-zinc-400 hover:text-white"
                                    }`}
                            >
                                <Icon size={17} />
                                {tab.label}

                                {tab.id === "requests" && requests.length > 0 && (
                                    <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs">
                                        {requests.length}
                                    </span>
                                )}
                            </button>
                        );
                    })}

                </section>

                <section className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#171622] px-4">
                    <Search size={18} className="text-zinc-500" />

                    <input
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        placeholder="Search people..."
                        className="w-full bg-transparent py-3 text-sm text-white outline-none placeholder:text-zinc-500"
                    />
                </section>

                {error && (
                    <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
                        {error}
                    </div>
                )}

                {loading ? (
                    <div className="py-16 text-center text-zinc-400">
                        Loading connections...
                    </div>
                ) : filteredList.length === 0 ? (
                    <div className="rounded-2xl border border-white/10 bg-[#171622] py-16 text-center">
                        <Users size={35} className="mx-auto mb-3 text-violet-300" />

                        <p className="font-semibold">
                            No users found
                        </p>

                        <p className="mt-2 text-sm text-zinc-400">
                            {activeTab === "requests"
                                ? "You don't have any pending follow requests."
                                : "Your connections will appear here."}
                        </p>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {filteredList.map(user => (
                            <UserCard
                                key={getUserId(user)}
                                user={user}
                            />
                        ))}
                    </div>
                )}

                <button
                    onClick={loadConnections}
                    disabled={loading}
                    className="w-full rounded-xl border border-violet-500/30 bg-violet-500/10 py-3 text-sm font-semibold text-violet-300 hover:bg-violet-500/20 disabled:opacity-50"
                >
                    {loading ? "Refreshing..." : "Refresh Connections"}
                </button>

            </main>
        </div>
    );
}
