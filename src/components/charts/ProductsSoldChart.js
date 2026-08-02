"use client";

import { signIn, useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import "./Chart.css";

import {
    Label,
    PolarGrid,
    PolarRadiusAxis,
    RadialBar,
    RadialBarChart,
  } from "recharts"
  
import { ChartContainer } from "@/components/ui/chart"

export default function ProductsSoldChart({ currentValue, maxValue, animateChart }) {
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

    if (status === "loading" || !session) {
        return (
            <div className="flex flex-col w-full min-h-screen text-center justify-center items-center">
                <div className="loader"></div>
            </div>
        );
    }

    const maxSold = maxValue; 
    const userSold = currentValue; 
  
    let userProgress = (userSold / maxSold) * 100;
    if (userProgress > 100) userProgress = 100;
  
    const chartData = [
      { name: "bg", value: 100, fill: "#111" }, 
      { name: "user", value: userProgress, fill: "#611aa8" },
    ];
  
    const chartConfig = {
      products: {
        label: "Products Sold",
      },
      [session.user?.name || "User"]: {
        label: session.user?.name,
        color: "#611aa8",
      },
    };

    return !animateChart ? (
      <div className="w-[210px] h-[210px]"></div>
    ) : (
      <div className="flex mx-2 max-w-[210px] max-h-[210px] justify-center items-center">
          <ChartContainer
            config={chartConfig}
            className={`${animateChart ? "" : "hidden"} mx-auto scale-90 hover:scale-95 aspect-square min-h-[210px] duration-300`}
          >
            <RadialBarChart
              data={chartData}
              startAngle={90}
              endAngle={-270}
              innerRadius={70}
              outerRadius={130}
              barSize={20}
            >
              <PolarGrid
                gridType="circle"
                radialLines={false}
                stroke="none"
                polarRadius={[85, 74]}
              />
              <RadialBar
                dataKey="value"
                data={[{ name: "bg", value: 100 }]} 
                fill="#111"
                cornerRadius={10}
              />
              <RadialBar
                dataKey="value"
                data={[{ name: "user", value: userProgress }]}
                fill="#611aa8"
                cornerRadius={10}
              />
              <PolarRadiusAxis domain={[0, maxSold]} tick={false} tickLine={false} axisLine={false}>
                <Label
                  content={({ viewBox }) => {
                    if (viewBox && "cx" in viewBox && "cy" in viewBox) {
                      return (
                        <text
                          x={viewBox.cx}
                          y={viewBox.cy}
                          textAnchor="middle"
                          dominantBaseline="middle"
                        >
                          <tspan
                            x={viewBox.cx}
                            y={viewBox.cy}
                            className="fill-white text-2xl font-bold"
                          >
                            {userSold}
                          </tspan>
                          <tspan
                            x={viewBox.cx}
                            y={(viewBox.cy || 0) + 24}
                            className="fill-white"
                          >
                            Products Sold
                          </tspan>
                        </text>
                      )
                    }
                  }}
                />
              </PolarRadiusAxis>
            </RadialBarChart>
          </ChartContainer>
      </div>
    );
}