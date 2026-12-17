
"use client";

import { useEffect, useState } from "react";
import { ArrowUp, ChevronDown } from "lucide-react";

export default function ScrollControls() {
    const [isAtBottom, setIsAtBottom] = useState(false);

    useEffect(() => {
        const checkScroll = () => {
            const atBottom =
                window.innerHeight + window.scrollY >=
                document.documentElement.scrollHeight - 100;

            setIsAtBottom(atBottom);
        };

        window.addEventListener("scroll", checkScroll, {
            passive: true
        });

        window.addEventListener("resize", checkScroll);

        checkScroll();

        return () => {
            window.removeEventListener("scroll", checkScroll);
            window.removeEventListener("resize", checkScroll);
        };
    }, []);

    const handleScroll = () => {
        if (isAtBottom) {
            window.scrollTo({
                top: 0,
                behavior: "smooth"
            });
        } else {
            window.scrollTo({
                top: document.documentElement.scrollHeight,
                behavior: "smooth"
            });
        }
    };

    return (
        <button
            type="button"
            onClick={handleScroll}
            aria-label={isAtBottom ? "Scroll to top" : "Scroll to bottom"}
            title={isAtBottom ? "Back to top" : "Scroll to bottom"}
            className="fixed bottom-6 right-6 z-40 flex h-12 w-12 items-center justify-center rounded-2xl border border-violet-300/30 bg-gradient-to-br from-violet-600 to-purple-700 text-white shadow-lg shadow-violet-900/30 transition-all duration-200 hover:scale-105 hover:shadow-violet-500/30"
        >
            {isAtBottom ? (
                <ArrowUp size={25} />
            ) : (
                <ChevronDown size={25} />
            )}
        </button>
    );
}
