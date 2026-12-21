
"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import AppSidebar from "./AppSidebar";
import ScrollControls from "./ScrollControls";

export default function AppLayout({ children }) {
    const pathname = usePathname();
    const router = useRouter();

    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [checkingAuth, setCheckingAuth] = useState(true);

    const isAuthPage =
        pathname === "/login" ||
        pathname === "/register";

    useEffect(() => {
        let cancelled = false;

        async function verifyAuthentication() {
            if (isAuthPage) {
                setCheckingAuth(false);
                return;
            }

            setCheckingAuth(true);

            const token = localStorage.getItem("gq_token");

            // No token: redirect to login
            if (!token) {
                router.replace("/login");
                return;
            }

            const API = (
                process.env.NEXT_PUBLIC_API_URL ||
                "https://growthquest-backend.onrender.com"
            ).replace(/\/+$/, "");

            try {
                const response = await fetch(
                    `${API}/api/auth/me`,
                    {
                        method: "GET",
                        headers: {
                            Authorization: `Bearer ${token}`,
                            "Content-Type": "application/json"
                        },
                        cache: "no-store"
                    }
                );

                if (!response.ok) {
                    throw new Error("Authentication failed");
                }

                const data = await response.json();

                if (data.success === false) {
                    throw new Error("Invalid session");
                }

                if (!cancelled) {
                    setIsAuthenticated(true);
                    setCheckingAuth(false);
                }

            } catch (error) {
                console.error("AUTH VERIFICATION ERROR:", error);

                localStorage.removeItem("gq_token");
                localStorage.removeItem("gq_user");

                if (!cancelled) {
                    setIsAuthenticated(false);
                    router.replace("/login");
                }
            }
        }

        verifyAuthentication();

        return () => {
            cancelled = true;
        };
    }, [pathname, isAuthPage, router]);

    // Login and register are public pages
    if (isAuthPage) {
        return <>{children}</>;
    }

    // Never show protected page before authentication check
    if (checkingAuth || !isAuthenticated) {
        return (
            <div className="min-h-screen bg-[#09090f] flex items-center justify-center">
                <div className="text-center">
                    <div className="w-10 h-10 border-4 border-purple-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-gray-400">
                        Verifying your GrowthQuest account...
                    </p>
                </div>
            </div>
        );
    }

    return (
        <>
            <AppSidebar />

            <div className="min-h-screen lg:ml-64">
                {children}
            </div>

            <ScrollControls />
        </>
    );
}
