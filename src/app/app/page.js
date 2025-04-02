"use client";

import { signIn, useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import { usePopup } from "@/components/PopUpContext";

export default function App() {
    const { data: session, status } = useSession();
    const router = useRouter();
    const [elapsedTime, setElapsedTime] = useState(0);

    useEffect(() => {
        if (status === "authenticated") return;
        if (status === "loading") return;

        const interval = setInterval(() => {
            setElapsedTime((prev) => {
                if (prev >= 1000) { 
                    signIn("discord", { callbackUrl: window.location.href });
                    clearInterval(interval);
                }
                return prev + 500; 
            });
        }, 500);

        return () => clearInterval(interval); 
    }, [status]);

    if (status === "loading") {
        return (
            <div className="flex flex-col w-full min-h-screen text-center justify-center items-center">
                <div className="loader"></div>
            </div>
        );
    }

    return (
        <div className="flex flex-col w-full min-h-screen text-center justify-center items-center">
            <h1>Welcome</h1>
            <p>{session?.user?.name}</p>
        </div>
    );
}
