
"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Script from "next/script";

import {
    Sparkles,
    Lock,
    ArrowRight,
    Mail,
    Target,
    Swords,
    Trophy,
    BookOpen,
    BrainCircuit,
    Zap
} from "lucide-react";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

function getGoogleEmail(idToken) {
    try {
        const payload = idToken.split(".")[1];
        const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");

        const decoded = JSON.parse(
            decodeURIComponent(
                atob(base64)
                    .split("")
                    .map(char =>
                        "%" + char.charCodeAt(0).toString(16).padStart(2, "0")
                    )
                    .join("")
            )
        );

        return decoded.email || "";
    } catch {
        return "";
    }
}

export default function LoginPage() {
    const router = useRouter();

    const googleInitialized = useRef(false);
    const googleRendered = useRef(false);

    const [password, setPassword] = useState("");
    const [idToken, setIdToken] = useState("");
    const [selectedEmail, setSelectedEmail] = useState("");

    const [email, setEmail] = useState("");
    const [otp, setOtp] = useState("");

    const [otpStep, setOtpStep] = useState(false);
    const [loading, setLoading] = useState(false);

    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    // GOOGLE SIGN-IN INITIALIZATION
    function initializeGoogle() {
        const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

        if (!clientId) {
            setError("Google Client ID is missing in frontend .env.local");
            return;
        }

        if (!window.google?.accounts?.id) {
            return;
        }

        const button = document.getElementById("googleLoginButton");

        if (!button || googleRendered.current) {
            return;
        }

        if (!googleInitialized.current) {
            window.google.accounts.id.disableAutoSelect();

            window.google.accounts.id.initialize({
                client_id: clientId,
                auto_select: false,

                callback: (response) => {
                    const token = response.credential;

                    setIdToken(token);
                    setSelectedEmail(getGoogleEmail(token));

                    setError("");
                    setMessage("Google account selected successfully.");
                }
            });

            googleInitialized.current = true;
        }
        // WAIT FOR GOOGLE SCRIPT AND BUTTON
        useEffect(() => {
            const interval = setInterval(() => {
                if (
                    window.google?.accounts?.id &&
                    document.getElementById("googleLoginButton")
                ) {
                    initializeGoogle();
                    clearInterval(interval);
                }
            }, 300);

            return () => clearInterval(interval);
        }, []);

        // LOGIN API
        async function handleLogin(e) {
            e.preventDefault();

            setError("");
            setMessage("");

            if (!idToken) {
                setError("Please select your Google account first.");
                return;
            }

            if (!password) {
                setError("Please enter your GrowthQuest password.");
                return;
            }

            setLoading(true);

            try {
                const response = await fetch(`${API}/api/auth/login`, {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify({
                        idToken,
                        password
                    })
                });

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(data.message || "Login failed");
                }

                setEmail(data.email);
                setOtpStep(true);

                setMessage(data.message || "OTP sent to your email.");

            } catch (err) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        }

        // VERIFY OTP API
        async function verifyOtp(e) {
            e.preventDefault();

            setError("");
            setLoading(true);

            try {
                const response = await fetch(
                    `${API}/api/auth/verify-login-otp`,
                    {
                        method: "POST",

                        headers: {
                            "Content-Type": "application/json"
                        },

                        body: JSON.stringify({
                            email,
                            otp
                        })
                    }
                );

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(
                        data.message || "OTP verification failed"
                    );
                }

                localStorage.setItem("gq_token", data.token);

                localStorage.setItem(
                    "gq_user",
                    JSON.stringify(data.user)
                );

                router.push("/");

            } catch (err) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        }

        return (
            <main className="min-h-screen bg-[#09090f] text-white lg:grid lg:grid-cols-[1.2fr_0.8fr]">

                {/* GOOGLE SCRIPT */}
                <Script
                    src="https://accounts.google.com/gsi/client"
                    strategy="afterInteractive"
                    onLoad={initializeGoogle}
                    onError={() => {
                        setError("Google Sign-In could not load.");
                    }}
                />

                {/* LEFT SIDE */}
                <section className="relative flex min-h-[650px] flex-col justify-center overflow-hidden border-b border-white/10 bg-gradient-to-br from-[#1c1235] via-[#100e1c] to-[#09090f] px-7 py-12 sm:px-12 lg:min-h-screen lg:border-b-0 lg:border-r lg:px-14 xl:px-20">

                    <div className="pointer-events-none absolute -left-20 top-20 h-80 w-80 rounded-full bg-violet-600/20 blur-[100px]" />

                    <div className="relative z-10 mx-auto w-full max-w-2xl">

                        {/* BRAND */}
                        <div className="mb-12 flex items-center gap-3">

                            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-600">
                                <Sparkles size={27} />
                            </div>

                            <div>
                                <h2 className="text-2xl font-bold">
                                    Growth<span className="text-violet-400">Quest</span>
                                </h2>

                                <p className="text-xs text-zinc-400">
                                    Level up your life
                                </p>
                            </div>

                        </div>

                        <p className="mb-4 text-sm font-bold uppercase tracking-[0.2em] text-violet-400">
                            Your Personal Growth Platform
                        </p>

                        <h1 className="text-4xl font-extrabold leading-tight sm:text-5xl xl:text-6xl">

                            Turn Your Dreams Into

                            <span className="block bg-gradient-to-r from-violet-400 to-fuchsia-400 bg-clip-text text-transparent">
                                Daily Achievements.
                            </span>

                        </h1>

                        <p className="mt-6 max-w-xl text-base leading-7 text-zinc-400">
                            GrowthQuest helps you set meaningful goals, learn new skills,
                            complete daily missions and track your personal growth.
                            Every small step takes you closer to your best self.
                        </p>

                        {/* HOW GROWTHQUEST WORKS */}
                        <div className="mt-10 rounded-3xl border border-violet-400/20 bg-white/[0.04] p-5 sm:p-7">

                            <div className="mb-6 flex items-center justify-between">

                                <div>
                                    <p className="text-xs font-semibold uppercase tracking-widest text-violet-300">
                                        How GrowthQuest Works
                                    </p>

                                    <h3 className="mt-2 text-xl font-bold">
                                        Your Growth Journey
                                    </h3>
                                </div>

                                <Zap size={30} className="text-violet-400" />

                            </div>

                            <div className="space-y-5">

                                {/* GOALS */}
                                <div className="flex items-center gap-4">

                                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-violet-500/15">
                                        <Target className="text-violet-400" size={25} />
                                    </div>

                                    <div>
                                        <h4 className="font-semibold">
                                            01. Set Your Goals
                                        </h4>

                                        <p className="text-sm text-zinc-400">
                                            Define what you want to learn and achieve.
                                        </p>
                                    </div>

                                </div>

                                {/* MISSIONS */}
                                <div className="flex items-center gap-4">

                                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-fuchsia-500/15">
                                        <Swords className="text-fuchsia-400" size={25} />
                                    </div>

                                    <div>
                                        <h4 className="font-semibold">
                                            02. Complete Daily Missions
                                        </h4>

                                        <p className="text-sm text-zinc-400">
                                            Follow your personalized daily learning plan.
                                        </p>
                                    </div>

                                </div>

                                {/* XP */}
                                <div className="flex items-center gap-4">

                                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-yellow-500/15">
                                        <Trophy className="text-yellow-400" size={25} />
                                    </div>

                                    <div>
                                        <h4 className="font-semibold">
                                            03. Earn XP & Level Up
                                        </h4>

                                        <p className="text-sm text-zinc-400">
                                            Track progress, build consistency and celebrate achievements.
                                        </p>
                                    </div>

                                </div>

                            </div>
                        </div>

                        {/* FEATURES */}
                        <div className="mt-7 grid grid-cols-2 gap-4">

                            <div className="flex items-center gap-2 text-sm text-zinc-300">
                                <BrainCircuit size={21} className="text-violet-400" />
                                AI Personal Mentor
                            </div>

                            <div className="flex items-center gap-2 text-sm text-zinc-300">
                                <BookOpen size={21} className="text-violet-400" />
                                Learning Library
                            </div>

                        </div>

                        <p className="mt-10 text-xs text-zinc-500">
                            Learn. Improve. Achieve. Repeat.
                        </p>

                    </div>
                </section>

                {/* RIGHT SIDE - LOGIN */}
                <section className="flex min-h-[650px] items-center justify-center bg-[#09090f] px-5 py-14 sm:px-10 lg:sticky lg:top-0 lg:h-screen lg:min-h-0 lg:self-start">

                    <div className="w-full max-w-md">

                        {/* LOGIN BRAND */}
                        <div className="mb-9 text-center">

                            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-600 shadow-xl shadow-violet-600/20">
                                <Sparkles size={30} />
                            </div>

                            <h1 className="text-3xl font-bold">
                                Growth<span className="text-violet-400">Quest</span>
                            </h1>

                            <p className="mt-3 text-sm text-zinc-400">
                                Welcome back! Continue your growth journey.
                            </p>

                        </div>

                        {!otpStep ? (
                            <>

                                {/* GOOGLE BUTTON */}
                                <div className="mb-6 flex min-h-[44px] justify-center">

                                    <div
                                        id="googleLoginButton"
                                        className="flex justify-center"
                                    ></div>

                                </div>

                                {/* SELECTED GOOGLE EMAIL */}
                                {selectedEmail && (

                                    <div className="mb-5 space-y-2">

                                        <label className="block text-sm text-zinc-300">
                                            Selected Google Email
                                        </label>

                                        <div className="flex items-center gap-3 rounded-xl border border-green-500/30 bg-green-500/10 px-4 py-3">

                                            <Mail size={18} className="text-green-400" />

                                            <span className="break-all text-sm text-green-300">
                                                {selectedEmail}
                                            </span>

                                        </div>

                                        <p className="text-center text-xs text-green-400">
                                            Google account selected ✓
                                        </p>

                                    </div>
                                )}

                                {/* PASSWORD LOGIN */}
                                <form onSubmit={handleLogin} className="space-y-5">

                                    <div>

                                        <label className="mb-2 block text-sm text-zinc-300">
                                            GrowthQuest Password
                                        </label>

                                        <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#13121e] px-4 focus-within:border-violet-500">

                                            <Lock size={18} className="text-zinc-500" />

                                            <input
                                                type="password"
                                                required
                                                value={password}
                                                onChange={(e) => setPassword(e.target.value)}
                                                placeholder="Enter your password"
                                                className="w-full bg-transparent py-4 text-sm outline-none"
                                            />

                                        </div>

                                    </div>

                                    <button
                                        type="submit"
                                        disabled={loading || !idToken}
                                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 py-4 font-semibold transition hover:bg-violet-500 disabled:opacity-50"
                                    >

                                        {loading ? "Sending OTP..." : "Continue"}

                                        {!loading && <ArrowRight size={18} />}

                                    </button>

                                </form>

                            </>
                        ) : (

                            /* OTP VERIFICATION */
                            <form onSubmit={verifyOtp} className="space-y-5">

                                <div className="text-center">

                                    <Mail size={32} className="mx-auto mb-3 text-violet-400" />

                                    <h2 className="text-xl font-semibold">
                                        Verify Your Email
                                    </h2>

                                    <p className="mt-2 text-sm text-zinc-400">
                                        OTP sent to {email}
                                    </p>

                                </div>

                                <input
                                    type="text"
                                    inputMode="numeric"
                                    maxLength={6}
                                    pattern="[0-9]{6}"
                                    required
                                    value={otp}
                                    onChange={(e) =>
                                        setOtp(e.target.value.replace(/\D/g, ""))
                                    }
                                    placeholder="Enter 6-digit OTP"
                                    className="w-full rounded-xl border border-white/10 bg-[#13121e] p-4 text-center text-xl tracking-[0.5em] outline-none"
                                />

                                <button
                                    type="submit"
                                    disabled={loading || otp.length !== 6}
                                    className="w-full rounded-xl bg-violet-600 py-4 font-semibold hover:bg-violet-500 disabled:opacity-50"
                                >
                                    {loading ? "Verifying..." : "Verify OTP & Login"}
                                </button>

                            </form>
                        )}

                        {/* SUCCESS MESSAGE */}
                        {message && (
                            <p className="mt-4 text-center text-sm text-green-400">
                                {message}
                            </p>
                        )}

                        {/* ERROR MESSAGE */}
                        {error && (
                            <p className="mt-4 rounded-lg bg-red-500/10 p-3 text-sm text-red-400">
                                {error}
                            </p>
                        )}

                        {/* REGISTER LINK */}
                        <p className="mt-8 text-center text-sm text-zinc-400">

                            Don&apos;t have an account?{" "}

                            <Link
                                href="/register"
                                className="font-semibold text-violet-400 hover:text-violet-300"
                            >
                                Create Account
                            </Link>

                        </p>

                        {/* FOOTER */}
                        <p className="mt-10 text-center text-xs text-zinc-600">
                            © 2026 GrowthQuest. Keep growing.
                        </p>

                    </div>
                </section>

            </main>
        );
    }
