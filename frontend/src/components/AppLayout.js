
"use client";

import { usePathname } from "next/navigation";
import AppSidebar from "./AppSidebar";
import ScrollControls from "./ScrollControls";

export default function AppLayout({ children }) {
    const pathname = usePathname();

    const isAuthPage =
        pathname === "/login" ||
        pathname === "/register";

    if (isAuthPage) {
        return <>{children}</>;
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
