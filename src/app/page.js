"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowDown, faShieldHalved, faTags, faUser, faFile, faGem, faCheck, faXmark } from "@fortawesome/free-solid-svg-icons";

import "./homepage.css";
import { faDiscord } from "@fortawesome/free-brands-svg-icons";

import HowItWorks from "@/components/HowItWorks";
import Footer from "@/components/Footer";

const fontClasses = [
  "--font-geist-mono",
  "font-title1",
  "font-title2",
  "font-title3",
];

export default function Home() {
  const [currentFontIndex, setCurrentFontIndex] = useState(0);
  const [enableFontChange, setEnableFontChange] = useState(false);

  const [showLogo, setShowLogo] = useState(false);

  // title text
  const [showTitleThe, setShowTitleThe] = useState(false);
  const [showTitleFuture, setShowTitleFuture] = useState(false);
  const [showTitleOf, setShowTitleOf] = useState(false);
  const [showTitleItemShops, setShowTitleItemShops] = useState(false);
  // title text

  const [showFeaturesButton, setShowFeaturesButton] = useState(false);

  const animationStart = 100;
  const animationDelay = 300;

  const showTitleTexts = () => {
    setTimeout(() => setShowTitleThe(true), 100)
    setTimeout(() => setShowTitleFuture(true), 200)
    setTimeout(() => setShowTitleOf(true), 300)
    setTimeout(() => setShowTitleItemShops(true), 400)
  };

  useEffect(() => {
    setTimeout(() => setShowLogo(true), animationStart);  

    // title text
    setTimeout(() => showTitleTexts(), animationStart + animationDelay);  
    if (showTitleItemShops) {
      setTimeout(() => {
        setEnableFontChange(true);
      }, 200);
    }
    // title text 

    setTimeout(() => setShowFeaturesButton(true), animationStart + (2*animationDelay));
  }, [showTitleItemShops]);

  useEffect(() => {
    if (enableFontChange) {
      const interval = setInterval(() => {
        setCurrentFontIndex((prevIndex) => (prevIndex + 1) % fontClasses.length);
      }, 850);
  
      return () => clearInterval(interval);
    }
  }, [enableFontChange]);

  return (
    <div className="bg-black overflow-x-clip">
      <div className="bg-black flex flex-col items-center justify-center h-full min-h-screen text-center">
        <div className="flex flex-col items-center font-bold">
          <Image src="/logo.png" width={128} height={128} alt="quickshop logo" className={`duration-800 ${showLogo ? "opacity-100 translate-y-0 blur-none" : "opacity-0 -translate-y-12 blur-[8px]"} p-5`} />
          <p className={`font-bold text-7xl text-white`}>
            <a className={`relative duration-800 ${showTitleThe ? "opacity-100 top-0 blur-none" : "opacity-0 -top-12 blur-[8px]"}`}>The </a> 
            <a className={`relative duration-800 ${showTitleFuture ? "opacity-100 top-0 blur-none" : "opacity-0 -top-12 blur-[8px]"}`}>future </a> 
            <a className={`relative duration-800 ${showTitleOf ? "opacity-100 top-0 blur-none" : "opacity-0 -top-12 blur-[8px]"}`}>of </a> 
            <a className={`relative duration-800 ${showTitleItemShops ? "opacity-100 top-0 blur-none" : "opacity-0 -top-12 blur-[8px]"} ${enableFontChange ? fontClasses[currentFontIndex] : ""} font-black text-purple`}>item shops</a>
          </p>
          <Link href="#features" className={`duration-800 ${showFeaturesButton ? "opacity-100 translate-y-0 blur-none" : "opacity-0 -translate-y-12 blur-[8px]"} text-xl animate-btn-border hover:scale-110 mt-10 bg-[#11111180] hover:bg-[#222] py-2 px-5 rounded-4xl`}>
            See more <FontAwesomeIcon className="bounce-arrow ml-2 font-black" icon={faArrowDown} />
          </Link>
        </div>
      </div>
      <div className="bg-black flex flex-col items-center justify-center h-full min-h-screen text-center" id="features">
        <h1 className="features-title text-6xl mt-6 font-black">Our <span className="text-purple-500">Features</span></h1>
        <div className="mt-5 grid lg:grid-cols-2 grid-cols-1 gap-5">
          <div className="card-left flex flex-col justify-between h-full p-10 rounded-4xl border-2 border-purple-500/50 text-left min-w-xs md:min-w-sm max-w-148">
            <h1 className="text-2xl font-bold"><FontAwesomeIcon icon={faShieldHalved} /> Fast & Secure</h1>
            <h1 className="mt-5 font-semibold text-xl">
              We use fast & secure <span>Stripe</span> services for
               handling our payments so our users can rely on us.</h1>
            <br/><br/>
            <Link 
              href="#how-it-works"
              className="mt-auto flex duration-300 bg-purple-800 hover:bg-purple-500/50 text-white border border-purple-500 items-center justify-center px-4 py-2 rounded-4xl text-xl font-bold"
            >How it works?</Link>
          </div>
          <div className="card-right flex flex-col justify-between h-full p-10 rounded-4xl border-2 border-purple-500/50 text-left min-w-xs md:min-w-sm max-w-148">
            <h1 className="text-2xl font-bold"><FontAwesomeIcon icon={faTags} /> Totaly Free</h1>
            <h1 className="mt-5 font-semibold text-xl">
              No <span>hidden fees, no catches</span>! Our platform is <span>completely free</span>,
              so you can use it without any limitations. <span>Zero cost</span>, maximum convenience!
            </h1>
            <br/><br/>
            <Link 
              href="#pricing"
              className="mt-auto flex duration-300 bg-purple-800 hover:bg-purple-500/50 text-white border border-purple-500 items-center justify-center px-4 py-2 rounded-4xl text-xl font-bold"
            >Check Pricing</Link>
          </div>
          <div className="card-left flex flex-col justify-between h-full p-10 rounded-4xl border-2 border-purple-500/50 text-left min-w-xs md:min-w-sm max-w-148">
            <h1 className="text-2xl font-bold"><FontAwesomeIcon icon={faUser} /> Easy-to-use</h1>
            <h1 className="mt-5 font-semibold text-xl">
              You don’t have to be an expert to use our platform! With an <span>intuitive interface and seamless design</span>,
              everything runs smoothly and without unnecessary complications.
            </h1>
            <br/><br/>
            <Link 
              href="/login"
              className="mt-auto flex duration-300 bg-purple-800 hover:bg-purple-500/50 text-white border border-purple-500 items-center justify-center px-4 py-2 rounded-4xl text-xl font-bold"
            >Try Out!</Link>
          </div>
          <div className="card-right flex flex-col justify-between h-full p-10 rounded-4xl border-2 border-purple-500/50 text-left min-w-xs md:min-w-sm max-w-148">
            <h1 className="text-2xl font-bold"><FontAwesomeIcon icon={faFile} /> Documentation</h1>
            <h1 className="mt-5 font-semibold text-xl">
              Got questions? Our <span>comprehensive documentation</span> provides all the information you need.
              You'll find guides, tips, and examples to help you make the most of our platform!
            </h1>
            <br/><br/>
            <Link 
              href="/docs"
              className="mt-auto flex duration-300 bg-purple-800 hover:bg-purple-500/50 text-white border border-purple-500 items-center justify-center px-4 py-2 rounded-4xl text-xl font-bold"
            >Documentation</Link>
          </div>
        </div>
      </div>
      <div className="bg-black flex flex-col items-center justify-center h-full min-h-screen text-left" id="how-it-works">
        <h1 className="features-title text-6xl mt-6 font-black">How it <span className="text-purple-500">works</span>?</h1>
        <h1 className="md:hidden block text-2xl font-bold">See the interactive presentation on <span className="text-purple-500 font-black">a bigger screen</span>!</h1>
        <HowItWorks />
      </div>
      <div className="bg-black flex flex-col items-center justify-center h-full min-h-screen text-center" id="pricing">
        <h1 className="features-title text-6xl mt-6 font-black"><span className="text-purple-500">Pricing</span></h1>
        <div className="mt-10 gap-5 grid grid-cols-1 lg:grid-cols-2">
          <div className="card-left cursor-pointer duration-300 flex flex-col justify-between h-full p-10 rounded-4xl hover:scale-105 border-2 border-white/50 text-left max-w-148">
            <h1 className="text-4xl text-left font-black">Basic</h1>
            <h1 className="mt-2 font-semibold text-left text-2xl">
              Completely <span className="!font-black">FREE</span>
            </h1>
            <ul className="mt-5 text-xl list-none list-inside">
              <li><FontAwesomeIcon className="font-black mr-2" icon={faCheck} /> Unlimited items</li>
              <li><FontAwesomeIcon className="font-black mr-2" icon={faCheck} /> Ultra fast & ultra secure</li>
              <li><FontAwesomeIcon className="font-black mr-2" icon={faCheck} /> Create up to <span>10</span> stores</li>
              <li><FontAwesomeIcon className="font-black mr-2" icon={faXmark} /> Get your <span>custom <FontAwesomeIcon icon={faDiscord} /></span> bot</li>
              <li><FontAwesomeIcon className="font-black mr-2" icon={faXmark} /> <span>24/7</span> customer support</li>
            </ul>
            <br/><br/>
            <Link 
              href="/welcome/basic"
              className="mt-auto flex duration-300 bg-white hover:bg-white/50 text-black border border-[#ddd] items-center justify-center px-4 py-2 rounded-4xl text-xl font-bold"
            >Try Now!</Link>
          </div>
          <div className="card-right cursor-pointer duration-300 flex flex-col justify-between h-full p-10 rounded-4xl hover:scale-105 border-2 border-purple-500/50 text-left max-w-148">
            <h1 className="text-4xl text-left font-black text-purple-500"><FontAwesomeIcon className="font-black mr-2" icon={faGem}/>Premium</h1>
            <h1 className="mt-2 font-semibold text-left text-2xl">
              Starting at <span className="!font-black">$4.99/mo</span>
            </h1>
            <ul className="mt-5 text-xl list-none list-inside">
              <li><FontAwesomeIcon className="font-black mr-2" icon={faCheck} /> Unlimited items</li>
              <li><FontAwesomeIcon className="font-black mr-2" icon={faCheck} /> Ultra fast & ultra secure</li>
              <li><FontAwesomeIcon className="font-black mr-2 text-purple-500" icon={faGem} /> Create <span>infinite</span> amount of stores</li>
              <li><FontAwesomeIcon className="font-black mr-2 text-purple-500" icon={faGem} /> Get your <span>custom <FontAwesomeIcon icon={faDiscord} /></span> bot</li>
              <li><FontAwesomeIcon className="font-black mr-2 text-purple-500" icon={faGem} /> <span>24/7</span> customer support</li>
            </ul>
            <br/><br/>
            <Link 
              href="/welcome/premium"
              className="mt-auto flex duration-300 bg-purple-800 hover:bg-purple-500/50 text-white border border-purple-500 items-center justify-center px-4 py-2 rounded-4xl text-xl font-bold"
            >Start Now!</Link>
          </div>
        </div>
      </div>
      <div className="bg-black mt-5">
        <Footer />
      </div>
    </div>
  );
}
