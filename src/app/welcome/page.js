"use client";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

export default function WelcomePage() {
    const pathname = usePathname();
    const router = useRouter();

    useEffect(() => {
        if (pathname !== "/welcome/basic" && pathname !== "/welcome/premium") {
            router.replace("/welcome/basic");
        }
    }, [pathname, router]);
}