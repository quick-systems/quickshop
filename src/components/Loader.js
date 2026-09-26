"use client";
import { useEffect, useState } from "react";

export default function LoaderWrapper() {
    const [isLoaded, setLoaded] = useState(false);
    const [isRemoved, setRemoved] = useState(false);

    useEffect(() => {
        const frame = requestAnimationFrame(() => setLoaded(true));
        const timer = setTimeout(() => setRemoved(true), 400);
        return () => {
            cancelAnimationFrame(frame);
            clearTimeout(timer);
        };
    }, []);

    if (isRemoved) return null;

    return (
        <div
            className={`${
                isLoaded ? "pointer-events-none scale-0 opacity-0" : "scale-100 opacity-100"
            } fixed z-[9999] flex h-screen w-full items-center justify-center bg-transparent backdrop-blur-xl duration-300`}
        >
            <div className="loader"></div>
        </div>
    );
}
