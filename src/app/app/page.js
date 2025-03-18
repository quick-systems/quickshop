"use client";

import { faSpinner } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { signIn, useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import React, { useEffect } from "react";

export default function App() {
    const { data: session, status } = useSession();
    const router = useRouter();

    useEffect(() => {
        if (status === "loading") return;

        if (!session) {
            if (typeof window !== "undefined") {
                signIn('discord');
            }
        } 
    }, [session, status, router]);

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
