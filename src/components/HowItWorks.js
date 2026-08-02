"use client";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faStripe } from "@fortawesome/free-brands-svg-icons";
import { faCreditCard, faBuildingColumns } from "@fortawesome/free-solid-svg-icons";

const STEPS = [
  {
    num: "01",
    title: "Player checks out",
    text: "A player picks an item from your shop and pays in seconds through Stripe's fast & secure checkout.",
  },
  {
    num: "02",
    title: "We handle the order",
    text: "quickshop confirms the payment and delivers the item on your server automatically.",
  },
  {
    num: "03",
    title: "You get paid",
    text: "Your earnings land straight in your bank account as a payout.",
  },
];

function Node({ active, icon, image, label }) {
  return (
    <div className={`hiw-node ${active ? "on" : ""}`}>
      <span className="hiw-node-icon">
        {image ? (
          <Image src={image} width={18} height={18} alt="" />
        ) : (
          <FontAwesomeIcon icon={icon} className="text-sm" />
        )}
      </span>
      {label}
    </div>
  );
}

export default function HowItWorks() {
  const sectionRef = useRef(null);
  const [stage, setStage] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const el = sectionRef.current;
      if (!el) return;
      const total = el.offsetHeight - window.innerHeight;
      if (total <= 0) return;
      const progress = Math.min(1, Math.max(0, -el.getBoundingClientRect().top / total));
      setStage(Math.min(STEPS.length - 1, Math.floor(progress * STEPS.length)));
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <div id="how-it-works" ref={sectionRef} className="relative bg-black h-[300vh]">
      <div className="sticky top-0 flex h-screen flex-col items-center justify-center px-6 py-20">
        <div className="w-full max-w-5xl">
          <div className="text-center">
            <p className="font-mono text-xs tracking-[0.3em] text-purple-500">HOW IT WORKS</p>
            <h2 className="mt-4 text-4xl md:text-5xl font-black text-white">From checkout to payout</h2>
          </div>

          <div className="mt-12 grid grid-cols-1 items-center gap-10 md:mt-16 md:grid-cols-2 md:gap-16">
            <div className="flex flex-col items-center md:items-start md:pl-10">
              <Node active={stage >= 0} icon={faCreditCard} label="Checkout" />
              <div className={`hiw-vline ${stage >= 0 ? "on" : ""}`}><div /></div>
              <Node active={stage >= 0} icon={faStripe} label="Stripe" />
              <div className={`hiw-vline ${stage >= 1 ? "on" : ""}`}><div /></div>
              <Node active={stage >= 1} image="/logo-2.png" label="quickshop" />
              <div className={`hiw-vline ${stage >= 2 ? "on" : ""}`}><div /></div>
              <Node active={stage >= 2} icon={faBuildingColumns} label="Your bank" />

              <div
                className={`hiw-toast mt-4 w-56 rounded-xl border border-white/10 bg-[#0d0d0f] px-4 py-3 text-left ${
                  stage >= 2 ? "on" : ""
                }`}
              >
                <p className="text-xs font-bold tracking-wide text-purple-500">PAYOUT SENT</p>
                <p className="mt-1 text-sm font-bold text-white">
                  payout #123 <span className="text-purple-500">+$293.49</span>
                </p>
              </div>
            </div>

            <div className="hidden md:flex flex-col gap-8">
              {STEPS.map((s, i) => (
                <div
                  key={s.num}
                  className={`border-l-2 pl-6 duration-300 ${
                    stage === i ? "border-purple-500 opacity-100" : "border-white/10 opacity-40"
                  }`}
                >
                  <span className="font-mono text-xs tracking-[0.3em] text-purple-500">{s.num}</span>
                  <h3 className="mt-2 text-xl font-bold text-white">{s.title}</h3>
                  <p className="mt-2 max-w-md text-base font-medium text-white/50">{s.text}</p>
                </div>
              ))}
            </div>

            <div key={stage} className="step-swap border-l-2 border-purple-500 pl-5 text-left md:hidden">
              <span className="font-mono text-xs tracking-[0.3em] text-purple-500">{STEPS[stage].num}</span>
              <h3 className="mt-2 text-lg font-bold text-white">{STEPS[stage].title}</h3>
              <p className="mt-2 text-base font-medium text-white/50">{STEPS[stage].text}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
