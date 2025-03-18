"use client";
import { use, useEffect } from "react";
import { useRouter } from "next/navigation";

import BasicOnboarding from "@/components/onboarding/BasicOnboarding";
import PremiumOnboarding from "@/components/onboarding/PremiumOnboarding";

export default function WelcomePage({ params }) {
    const router = useRouter();
    const resolvedParams = use(params);
    const { type } = resolvedParams;

    useEffect(() => {
        if (type !== "basic" && type !== "premium") {
            router.replace("/welcome/basic");
        }
    }, [type, router]);

    return (
        <div className="bg-black">
            <div className="bg-black flex flex-col items-center justify-center h-full min-h-screen text-center">
                {type === "basic" && <BasicOnboarding />}
                {type === "premium" && <PremiumOnboarding />}
            </div>
        </div>
    );
}
