
"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Target,
  Map,
  Swords,
  BrainCircuit,
  BookOpen,
  Trophy,
  Users,
  Settings,
  Bell,
  Search,
  Flame,
  Zap,
  Star,
  ChevronRight,
  Lock,
  Check,
  Menu,
  X,
  Sparkles,
  Clock3,
  CircleUserRound,
  ArrowUpRight,
  LogOut
} from "lucide-react";

import GlobalSearch from "../components/GlobalSearch";

const API_ROOT = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"
)
  .replace(/\/+$/, "")
  .replace(/\/api$/, "");

const API = `${API_ROOT}/api`;

const getAuthHeaders = () => {
  const token = localStorage.getItem("gq_token");

  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
};

const navigation = [
  { name: "Dashboard", icon: LayoutDashboard },
  { name: "My Goals", icon: Target },
  { name: "Roadmap", icon: Map },
  { name: "Daily Missions", icon: Swords },
  { name: "AI Mentor", icon: BrainCircuit },
  { name: "Learning Library", icon: BookOpen },
  { name: "Achievements", icon: Trophy },
  { name: "Community", icon: Users }
];

const levels = [
  { number: 1, name: "The Beginning", status: "completed" },
  { number: 2, name: "Consistency", status: "completed" },
  { number: 3, name: "Skill Builder", status: "current" },
  { number: 4, name: "The Creator", status: "locked" },
  { number: 5, name: "Mastermind", status: "locked" }
];

function Sidebar({ active, setActive, open, setOpen, router }) {
  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/70 lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-white/10 bg-[#0d0c16] p-5 transition-transform lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"
          }`}
      >
        <div className="mb-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-600">
              <Sparkles size={22} />
            </div>

            <div>
              <h1 className="text-lg font-bold tracking-wide">
                Growth<span className="text-violet-400">Quest</span>
              </h1>
              <p className="text-xs text-zinc-500">
                Level up your life
              </p>
            </div>
          </div>

          <button
            className="text-zinc-400 lg:hidden"
            onClick={() => setOpen(false)}
          >
            <X />
          </button>
        </div>

        <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-widest text-zinc-600">
          Workspace
        </p>

        <nav className="flex-1 space-y-1">
          {navigation.map((item) => {
            const Icon = item.icon;
            const selected = active === item.name;

            return (
              <button
                key={item.name}
                onClick={() => {
                  setActive(item.name);
                  setOpen(false);

                  if (item.name === "My Goals") {
                    router.push("/goals");
                  }

                  if (item.name === "Daily Missions") {
                    router.push("/missions");
                  }

                  if (item.name === "Dashboard") {
                    router.push("/");
                  }
                }}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm transition ${selected
                  ? "bg-violet-600/15 font-semibold text-violet-300"
                  : "text-zinc-400 hover:bg-white/5 hover:text-white"
                  }`}
              >
                <Icon size={18} />
                {item.name}

                {selected && (
                  <span className="ml-auto h-2 w-2 rounded-full bg-violet-400" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="rounded-2xl border border-violet-500/20 bg-violet-500/10 p-4">
          <div className="mb-2 flex items-center gap-2 text-violet-300">
            <Sparkles size={17} />
            <span className="text-sm font-semibold">AI Mentor</span>
          </div>

          <p className="mb-3 text-xs leading-5 text-zinc-400">
            Your personal guide is ready to help you grow.
          </p>

          <button
            onClick={() => setActive("AI Mentor")}
            className="flex items-center gap-2 text-xs font-semibold text-violet-300"
          >
            Talk to mentor <ArrowUpRight size={14} />
          </button>
        </div>

        <button
          onClick={() => setActive("Settings")}
          className="mt-5 flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-zinc-400 hover:bg-white/5"
        >
          <Settings size={18} />
          Settings
        </button>
      </aside>
    </>
  );
}

function StatCard({ icon: Icon, label, value, detail, color }) {
  return (
    <div className="glass-panel rounded-2xl p-5">
      <div className="mb-4 flex items-center justify-between">
        <span className="text-sm text-zinc-400">{label}</span>

        <div className={`rounded-xl p-2 ${color}`}>
          <Icon size={19} />
        </div>
      </div>

      <h3 className="text-2xl font-bold">{value}</h3>
      <p className="mt-1 text-xs text-zinc-500">{detail}</p>
    </div>
  );
}

function localDateKey(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export default function Dashboard() {
  const router = useRouter();

  const [user, setUser] = useState(null);

  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const [active, setActive] = useState("Dashboard");

  const [menuOpen, setMenuOpen] = useState(false);
  const [goals, setGoals] = useState([]);
  const [missions, setMissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingTask, setUpdatingTask] = useState(null);

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  const profileInputRef = useRef(null);
  const notificationRef = useRef(null);

  const [searchQuery, setSearchQuery] = useState("");

  // LOAD COMMUNITY NOTIFICATIONS
  async function loadNotifications() {
    try {
      const token = localStorage.getItem("gq_token");
      if (!token) return;

      setNotificationsLoading(true);

      const response = await fetch(`${API}/community/notifications`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Could not load notifications");
      }

      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);

    } catch (error) {
      console.error("Notifications error:", error);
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
        `${API}/community/notifications/${notificationId}/read`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Could not mark as read");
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
      console.error("Mark notification read error:", error);
    }
  }

  // MARK ALL NOTIFICATIONS AS READ
  async function markAllNotificationsRead() {
    try {
      const token = localStorage.getItem("gq_token");
      if (!token) return;

      const response = await fetch(
        `${API}/community/notifications/read-all`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Could not mark all as read");
      }

      setNotifications(previous =>
        previous.map(item => ({ ...item, isRead: true }))
      );

      setUnreadCount(0);

    } catch (error) {
      console.error("Mark all notifications error:", error);
    }
  }

  // OPEN NOTIFICATION
  async function handleNotificationClick(notification) {
    if (!notification.isRead) {
      await markNotificationRead(notification._id);
    }

    setNotificationOpen(false);

    if (notification.type === "follow") {
      const message = (notification.message || "").toLowerCase();

      if (message.includes("follow request")) {
        router.push("/community/follow?tab=requests");
        return;
      }

      const senderId =
        typeof notification.sender === "object"
          ? notification.sender?._id
          : notification.sender;

      if (senderId) {
        router.push(`/community/profile/${senderId}`);
      }

      return;
    }

    router.push("/community");
  }
  // UPLOAD PROFILE IMAGE
  async function handleProfileImageUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
      alert("Please select JPG, PNG or WEBP image.");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert("Image size must be less than 5 MB.");
      event.target.value = "";
      return;
    }

    try {
      setUploadingImage(true);

      const token = localStorage.getItem("gq_token");
      const formData = new FormData();

      formData.append("profileImage", file);

      const response = await fetch(`${API}/auth/profile/image`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`
        },
        body: formData
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Image upload failed.");
      }

      setUser(previous => ({
        ...previous,
        profileImage: data.profileImage
      }));

      alert("Profile picture updated successfully!");

    } catch (error) {
      alert(error.message || "Could not upload profile image.");
    } finally {
      setUploadingImage(false);
      event.target.value = "";
    }
  }

  // LOGOUT
  function handleLogout() {
    localStorage.removeItem("gq_token");
    localStorage.removeItem("gq_user");
    sessionStorage.clear();

    setUser(null);
    router.replace("/login");
  }

  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const token = localStorage.getItem("gq_token");

      if (!token) {
        router.push("/login");
        return;
      }

      const headers = getAuthHeaders();

      // Load logged-in user XP and level
      const profileResponse = await fetch(`${API}/auth/me`, {
        method: "GET",
        headers
      });

      const profileData = await profileResponse.json();

      if (!profileResponse.ok || !profileData.success) {
        throw new Error(profileData.message || "Could not load user profile.");
      }

      setUser(profileData.user);

      // Step 1: Generate/update schedule.
      const scheduleResponse = await fetch(`${API}/scheduler/today`, {
        method: "GET",
        headers
      });

      const scheduleData = await scheduleResponse.json();

      if (!scheduleResponse.ok || !scheduleData.success) {
        throw new Error(
          scheduleData.message || "Could not generate today's schedule."
        );
      }

      // Step 2: Load goals and scheduled tasks.
      const [goalsResponse, tasksResponse] = await Promise.all([
        fetch(`${API}/goals/all`, { headers }),
        fetch(`${API}/scheduler/all`, { headers })
      ]);

      const goalsData = await goalsResponse.json();
      const tasksData = await tasksResponse.json();

      if (!goalsResponse.ok || !goalsData.success) {
        throw new Error(goalsData.message || "Could not load goals.");
      }

      if (!tasksResponse.ok || !tasksData.success) {
        throw new Error(tasksData.message || "Could not load scheduled tasks.");
      }

      const savedGoals = goalsData.goals || [];
      const savedTasks = tasksData.tasks || [];

      setGoals(savedGoals);

      const today = localDateKey(new Date());

      const todaysTasks = savedTasks
        .filter((task) => {
          return task.date && localDateKey(task.date) === today;
        })
        .sort((a, b) => {
          return (a.startTime || "").localeCompare(b.startTime || "");
        });

      setMissions(todaysTasks);

    } catch (err) {
      setError(err.message || "Something went wrong.");

      if (
        err.message?.toLowerCase().includes("token") ||
        err.message?.toLowerCase().includes("authentication") ||
        err.message?.toLowerCase().includes("unauthorized")
      ) {
        localStorage.removeItem("gq_token");
        router.push("/login");
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadDashboard();
    loadNotifications();
  }, [loadDashboard]);

  useEffect(() => {
    if (!notificationOpen) return;

    function handleOutsideClick(event) {
      if (
        notificationRef.current &&
        !notificationRef.current.contains(event.target)
      ) {
        setNotificationOpen(false);
      }
    }

    function handleEscape(event) {
      if (event.key === "Escape") {
        setNotificationOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [notificationOpen]);

  async function completeMission(mission) {
    if (updatingTask || mission.status === "completed") return;

    try {
      setUpdatingTask(mission.taskId);
      setError("");

      const response = await fetch(
        `${API}/goals/${mission.goalId}/tasks/${mission.taskId}/complete`,
        {
          method: "PATCH",
          headers: getAuthHeaders()
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Could not complete task.");
      }

      await loadDashboard();

    } catch (err) {
      setError(err.message || "Could not complete task.");
    } finally {
      setUpdatingTask(null);
    }
  }

  const completed = missions.filter(
    (mission) => mission.status === "completed"
  ).length;

  const totalTasks = goals.reduce(
    (sum, goal) => sum + (goal.tasks?.length || 0),
    0
  );

  const completedTasks = goals.reduce(
    (sum, goal) =>
      sum + (goal.tasks || []).filter(
        (task) => task.status === "completed"
      ).length,
    0
  );

  const overallProgress = totalTasks
    ? Math.round((completedTasks / totalTasks) * 100)
    : 0;

  const currentLevel = Number(user?.currentLevel) || 1;
  const totalXP = Number(user?.totalXP) || 0;

  const xpPerLevel = 100;
  const currentLevelXP = totalXP % xpPerLevel;
  const remainingXP = xpPerLevel - currentLevelXP;
  const xpProgress = Math.round((currentLevelXP / xpPerLevel) * 100);

  const levelNames = [
    "The Beginning",
    "Consistency",
    "Skill Builder",
    "The Creator",
    "Mastermind"
  ];

  const currentLevelName =
    levelNames[Math.min(currentLevel - 1, 4)];

  const isMaxLevel = currentLevel >= 5;

  const mainGoal = goals[0];

  // GLOBAL SEARCH LOGIC
  const searchTerm = searchQuery.trim().toLowerCase();

  const sectionRoutes = {
    Dashboard: "/",
    "My Goals": "/goals",
    Roadmap: "/roadmap",
    "Daily Missions": "/missions",
    Community: "/community"
  };

  const searchResults = searchTerm
    ? [
      ...navigation
        .filter(item =>
          item.name.toLowerCase().includes(searchTerm)
        )
        .map(item => ({
          type: "Section",
          title: item.name,
          detail: "Open section",
          href: sectionRoutes[item.name]
        })),

      ...goals
        .filter(goal =>
          `${goal.title || ""} ${goal.description || ""}`
            .toLowerCase()
            .includes(searchTerm)
        )
        .map(goal => ({
          type: "Goal",
          title: goal.title,
          detail: goal.description || "Your goal",
          href: "/goals"
        })),

      ...missions
        .filter(mission =>
          `${mission.taskTitle || ""} ${mission.goalTitle || ""}`
            .toLowerCase()
            .includes(searchTerm)
        )
        .map(mission => ({
          type: "Mission",
          title: mission.taskTitle,
          detail: mission.goalTitle || "Daily mission",
          href: "/missions"
        }))
    ]
    : [];

  return (
    <div className="min-h-screen bg-[#09090f] text-white">

      <main className="min-h-screen">


        <header className="sticky top-0 z-30 min-h-20 border-b border-white/10 bg-[#09090f]/95 px-4 py-3 backdrop-blur-xl md:px-8">
          <div className="flex min-h-14 w-full items-center justify-between gap-4">

            {/* LEFT: PAGE TITLE */}
            <div className="min-w-0 shrink-0">
              <p className="text-xs text-zinc-500">
                Workspace / {active}
              </p>
              <h2 className="font-semibold text-white">
                {active}
              </h2>
            </div>

            {/* RIGHT: HEADER ACTIONS */}
            {/* RIGHT: HEADER ACTIONS */}
            <div className="flex min-w-0 items-center justify-end gap-2 sm:gap-3">

              {/* GLOBAL SEARCH */}
              <div className="shrink-0">
                <GlobalSearch />
              </div>

              {/* NOTIFICATIONS */}
              <div className="relative shrink-0" ref={notificationRef}>
                <button
                  type="button"
                  onClick={() => {
                    const nextOpen = !notificationOpen;
                    setNotificationOpen(nextOpen);

                    if (nextOpen) {
                      loadNotifications();
                    }
                  }}
                  title="Notifications"
                  className="relative flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 text-zinc-300 transition hover:bg-white/10 hover:text-white"
                >
                  <Bell size={19} />

                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-violet-500 px-1 text-[10px] font-bold text-white">
                      {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                  )}
                </button>

                {notificationOpen && (
                  <div className="absolute right-0 top-14 z-[100] w-[340px] max-w-[90vw] overflow-hidden rounded-2xl border border-white/10 bg-[#151321] shadow-2xl">

                    <div className="flex items-center justify-between border-b border-white/10 p-4">
                      <div>
                        <h3 className="font-semibold text-white">
                          Notifications
                        </h3>

                        <p className="text-xs text-zinc-500">
                          {unreadCount} unread notifications
                        </p>

                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={markAllNotificationsRead}
                            className="mt-2 text-xs font-semibold text-violet-300 hover:text-violet-200"
                          >
                            Mark all read
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setNotificationOpen(false)}
                        className="rounded-lg p-2 text-zinc-400 hover:bg-white/10 hover:text-white"
                        title="Close notifications"
                      >
                        <X size={18} />
                      </button>
                    </div>

                    <div className="max-h-[380px] overflow-y-auto">
                      {notificationsLoading ? (
                        <p className="p-6 text-center text-sm text-zinc-400">
                          Loading notifications...
                        </p>
                      ) : notifications.length === 0 ? (
                        <p className="p-6 text-center text-sm text-zinc-400">
                          No notifications yet.
                        </p>
                      ) : (
                        notifications.map((notification) => (
                          <button
                            type="button"
                            key={notification._id}
                            onClick={() => handleNotificationClick(notification)}
                            className={`flex w-full gap-3 border-b border-white/5 p-4 text-left transition hover:bg-white/5 ${notification.isRead
                              ? "opacity-60"
                              : "bg-violet-500/5"
                              }`}
                          >
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-violet-500/15 text-violet-300">
                              <Bell size={16} />
                            </div>

                            <div className="min-w-0 flex-1">
                              <p className="text-sm text-zinc-200">
                                {notification.message || "New notification"}
                              </p>

                              <p className="mt-1 text-[11px] text-zinc-500">
                                {notification.createdAt
                                  ? new Date(notification.createdAt).toLocaleString()
                                  : "Recent"}
                              </p>
                            </div>

                            {!notification.isRead && (
                              <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-violet-400" />
                            )}
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* PROFILE IMAGE INPUT */}
              <input
                ref={profileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={handleProfileImageUpload}
              />

              {/* PROFILE */}
              <div className="flex min-w-0 max-w-[190px] items-center gap-2 rounded-xl border border-white/10 p-2 sm:max-w-[230px]">

                <button
                  type="button"
                  onClick={() => {
                    if (user?._id) {
                      router.push(`/community/profile/${user._id}`);
                    }
                  }}
                  title="Open my profile"
                  className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-violet-400/40 bg-violet-500/15"
                >
                  {user?.profileImage ? (
                    <img
                      src={
                        user.profileImage.startsWith("http")
                          ? user.profileImage
                          : `${API.replace(/\/api\/?$/, "")}${user.profileImage}`
                      }
                      alt="Profile"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <CircleUserRound size={21} className="text-violet-300" />
                  )}
                </button>

                <div className="hidden min-w-0 flex-1 sm:block">
                  <p className="truncate text-sm font-semibold text-white">
                    {user?.name || "Explorer"}
                  </p>

                  <button
                    type="button"
                    disabled={uploadingImage}
                    onClick={() => profileInputRef.current?.click()}
                    className="text-[10px] text-violet-300 hover:text-violet-200 disabled:opacity-50"
                  >
                    {uploadingImage ? "Uploading..." : "Change picture"}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => profileInputRef.current?.click()}
                  disabled={uploadingImage}
                  title="Upload profile picture"
                  className="shrink-0 rounded-lg p-1 text-zinc-400 hover:bg-white/10 hover:text-white disabled:opacity-50"
                >
                  <span className="text-xs">+</span>
                </button>
              </div>
            </div>
          </div>
        </header>



        <div className="mx-auto max-w-7xl space-y-7 p-5 md:p-8">

          <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="mb-2 text-sm text-violet-300">
                YOUR PERSONAL GROWTH JOURNEY
              </p>

              <h1 className="text-3xl font-bold md:text-4xl">
                Welcome back, <span className="gradient-text">Explorer!</span>
              </h1>

              <p className="mt-2 text-sm text-zinc-400">
                Small steps every day. Big changes over time.
              </p>
            </div>

            <button
              onClick={() => router.push("/goals/create")}
              className="flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold transition hover:bg-violet-500"
            >
              <Target size={17} /> Create a Goal
            </button>
          </section>

          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
              {error}

              <button
                onClick={loadDashboard}
                className="ml-3 underline"
              >
                Retry
              </button>
            </div>
          )}

          {/* MAIN GOAL */}
          <section className="relative overflow-hidden rounded-3xl border border-violet-400/20 bg-gradient-to-br from-[#211644] via-[#17142d] to-[#101827] p-6 md:p-8">
            <div className="absolute -right-20 -top-24 h-72 w-72 rounded-full bg-violet-600/20 blur-3xl" />

            <div className="relative grid gap-7 md:grid-cols-[1fr_230px] md:items-center">
              <div>
                <div className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-violet-300">
                  <Star size={15} /> Current Main Goal
                </div>

                <h2 className="max-w-xl text-2xl font-bold md:text-3xl">
                  {loading
                    ? "Loading your goal..."
                    : mainGoal?.title || "No active goal yet"}
                </h2>

                <p className="mt-3 max-w-xl text-sm leading-6 text-zinc-400">
                  {mainGoal?.description ||
                    "Create your first goal to begin your growth journey."}
                </p>

                <div className="mt-6 flex flex-wrap items-center gap-4">
                  <span className="rounded-lg bg-white/10 px-3 py-2 text-xs text-zinc-300">
                    {goals.length} Active Goal{goals.length === 1 ? "" : "s"}
                  </span>

                  <span className="flex items-center gap-1 text-xs text-zinc-400">
                    <Flame size={15} className="text-orange-400" />
                    Keep your consistency
                  </span>
                </div>
              </div>

              <div className="mx-auto flex h-40 w-40 flex-col items-center justify-center rounded-full border-[8px] border-violet-400/20 bg-violet-500/10 level-glow">
                <span className="text-4xl font-bold">
                  {loading ? "--" : `${overallProgress}%`}
                </span>

                <span className="mt-1 text-xs text-zinc-400">
                  Overall progress
                </span>
              </div>
            </div>
          </section>

          {/* XP & LEVEL PROGRESS */}
          <section className="relative overflow-hidden rounded-3xl border border-violet-400/20 bg-gradient-to-br from-[#211644] via-[#17142d] to-[#101827] p-6 md:p-8">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-violet-300">
                  Your Level Progress
                </p>

                <h2 className="mt-2 text-2xl font-bold">
                  Level {currentLevel}: {currentLevelName}
                </h2>
              </div>

              <div className="rounded-2xl bg-violet-500/20 p-4">
                <Trophy size={30} className="text-yellow-300" />
              </div>
            </div>

            <div className="mb-3 flex items-end justify-between">
              <div>
                <p className="text-3xl font-bold">{totalXP} XP</p>
                <p className="mt-1 text-xs text-zinc-400">
                  Total earned XP
                </p>
              </div>

              <p className="text-sm font-bold text-violet-300">
                {isMaxLevel ? "MAX LEVEL" : `${xpProgress}%`}
              </p>
            </div>

            <div className="h-3 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-all duration-700"
                style={{
                  width: `${isMaxLevel ? 100 : xpProgress}%`
                }}
              />
            </div>

            <div className="mt-3 flex justify-between text-xs text-zinc-400">
              <span>{currentLevelXP} / 100 XP</span>

              <span>
                {isMaxLevel
                  ? "You reached the highest level!"
                  : `${remainingXP} XP to Level ${currentLevel + 1}`}
              </span>
            </div>
          </section>

          {/* DASHBOARD STATS */}
          <section className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            <StatCard
              icon={Target}
              label="Total Goals"
              value={goals.length}
              detail="Your active goals"
              color="bg-violet-500/15 text-violet-300"
            />

            <StatCard
              icon={Trophy}
              label="Completed Tasks"
              value={completedTasks}
              detail={`Out of ${totalTasks} total tasks`}
              color="bg-yellow-500/15 text-yellow-300"
            />

            <StatCard
              icon={Flame}
              label="Pending Tasks"
              value={totalTasks - completedTasks}
              detail="Tasks remaining"
              color="bg-orange-500/15 text-orange-300"
            />

            <StatCard
              icon={Check}
              label="Today's Missions"
              value={`${completed}/${missions.length}`}
              detail="Completed today"
              color="bg-emerald-500/15 text-emerald-300"
            />
          </section>

          {/* TODAY'S MISSIONS */}
          <section className="grid gap-6 xl:grid-cols-[1.35fr_0.85fr]">
            <div className="glass-panel rounded-2xl p-5 md:p-6">
              <div className="mb-6 flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold">Today's Missions</h2>
                  <p className="mt-1 text-xs text-zinc-500">
                    Your scheduled tasks for today.
                  </p>
                </div>

                <span className="rounded-lg bg-violet-500/15 px-3 py-2 text-xs text-violet-300">
                  {missions.length} tasks
                </span>
              </div>

              <div className="mb-5 h-2 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-violet-600 to-cyan-400 transition-all"
                  style={{
                    width: `${missions.length
                      ? (completed / missions.length) * 100
                      : 0
                      }%`
                  }}
                />
              </div>

              {loading ? (
                <p className="py-8 text-center text-sm text-zinc-400">
                  Loading missions...
                </p>
              ) : missions.length === 0 ? (
                <p className="py-8 text-center text-sm text-zinc-400">
                  No tasks scheduled for today. Create a goal or check your availability.
                </p>
              ) : (
                <div className="space-y-3">
                  {missions.map((mission) => (
                    <div
                      key={mission.taskId}
                      className="flex items-center gap-3 rounded-xl border border-white/5 bg-white/[0.025] p-4"
                    >
                      <button
                        disabled={
                          mission.status === "completed" ||
                          updatingTask === mission.taskId
                        }
                        onClick={() => completeMission(mission)}
                        aria-label={`Complete ${mission.taskTitle}`}
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${mission.status === "completed"
                          ? "border-emerald-400 bg-emerald-500 text-white"
                          : "border-zinc-600 text-transparent hover:border-violet-400"
                          } disabled:cursor-not-allowed`}
                      >
                        {updatingTask === mission.taskId ? (
                          <span className="text-[10px]">...</span>
                        ) : (
                          <Check size={14} />
                        )}
                      </button>

                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold">
                          {mission.taskTitle}
                        </p>

                        <p className="mt-1 text-xs text-zinc-500">
                          {mission.goalTitle} · {mission.startTime || "--"} – {mission.endTime || "--"}
                        </p>
                      </div>

                      <span
                        className={`shrink-0 text-xs ${mission.status === "completed"
                          ? "text-emerald-400"
                          : "text-violet-300"
                          }`}
                      >
                        {mission.status === "completed"
                          ? "Completed"
                          : "Pending"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* LEVEL ROADMAP */}
            <div className="glass-panel rounded-2xl p-5 md:p-6">
              <div className="mb-6 flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold">Level Roadmap</h2>
                  <p className="mt-1 text-xs text-zinc-500">
                    Your journey to mastery
                  </p>
                </div>

                <Map size={19} className="text-violet-300" />
              </div>

              <div className="relative space-y-5 pl-2">
                <div className="absolute bottom-5 left-[25px] top-5 w-0.5 bg-white/10" />

                {levels.map((level) => (
                  <div
                    key={level.number}
                    className="relative flex items-center gap-4"
                  >
                    <div
                      className={`z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 ${level.status === "completed"
                        ? "border-emerald-400 bg-emerald-500/20 text-emerald-300"
                        : level.status === "current"
                          ? "level-glow border-violet-400 bg-violet-600 text-white"
                          : "border-zinc-700 bg-[#171722] text-zinc-600"
                        }`}
                    >
                      {level.status === "completed" ? (
                        <Check size={19} />
                      ) : level.status === "locked" ? (
                        <Lock size={17} />
                      ) : (
                        <Star size={19} />
                      )}
                    </div>

                    <div className="flex-1">
                      <p
                        className={`text-sm font-semibold ${level.status === "locked"
                          ? "text-zinc-600"
                          : "text-white"
                          }`}
                      >
                        Level {level.number}: {level.name}
                      </p>

                      <p className="mt-1 text-xs capitalize text-zinc-500">
                        {level.status}
                      </p>
                    </div>

                    {level.status === "current" && (
                      <span className="rounded-lg bg-violet-500/15 px-2 py-1 text-[10px] font-bold text-violet-300">
                        YOU ARE HERE
                      </span>
                    )}
                  </div>
                ))}
              </div>

              <button
                onClick={() => router.push("/roadmap")}
                className="mt-7 flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 py-3 text-sm text-zinc-300 transition hover:bg-white/5"
              >
                View full roadmap <ChevronRight size={16} />
              </button>
            </div>
          </section>

          {/* AI MENTOR AND DAILY TIP */}
          <section className="grid gap-6 md:grid-cols-2">
            <div className="glass-panel rounded-2xl p-5 md:p-6">
              <div className="mb-4 flex items-center gap-2">
                <div className="rounded-xl bg-violet-500/15 p-2 text-violet-300">
                  <BrainCircuit size={20} />
                </div>

                <h2 className="font-bold">Your AI Mentor</h2>
              </div>

              <p className="text-sm leading-6 text-zinc-400">
                Need help planning your next step? Your AI mentor can help
                you break big goals into manageable actions.
              </p>

              <button
                onClick={() => setActive("AI Mentor")}
                className="mt-5 flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-sm font-semibold hover:bg-violet-500"
              >
                <Sparkles size={16} /> Open AI Mentor
              </button>
            </div>

            <div className="glass-panel rounded-2xl p-5 md:p-6">
              <div className="mb-4 flex items-center gap-2">
                <div className="rounded-xl bg-cyan-500/15 p-2 text-cyan-300">
                  <Clock3 size={20} />
                </div>

                <h2 className="font-bold">Daily Growth Tip</h2>
              </div>

              <p className="text-sm leading-6 text-zinc-300">
                Focus on consistency rather than perfection. A small
                completed mission is better than a perfect plan you never start.
              </p>

              <p className="mt-4 text-xs text-cyan-300">
                <Sparkles size={13} className="mr-1 inline" />
                Your daily reminder
              </p>
            </div>
          </section>

          <footer className="border-t border-white/10 py-6 text-center text-xs text-zinc-600">
            Growth Quest · Your journey, your progress.
          </footer>

        </div>
      </main>
    </div>
  );
}