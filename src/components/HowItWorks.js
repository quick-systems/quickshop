"use client";
import { useEffect, useState } from "react";

import Image from "next/image";
import Link from "next/link";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faStripe } from "@fortawesome/free-brands-svg-icons";
import { faDollarSign, faMoneyBill, faWallet } from "@fortawesome/free-solid-svg-icons";

export default function HowItWorksWrapper({ children }) {
    const [checkoutBtnDisabled, setCheckoutBtnDisabled] = useState(false);
    const [stripeBtnReacted, setStripeBtnReacted] = useState(false);
    const [moveTheMoney, setMoveTheMoney] = useState(false);
    const [moneyInWallet, setMoneyInWallet] = useState(false);
  
    const animateWorks = () => {
      if(checkoutBtnDisabled) return;
      setCheckoutBtnDisabled(true)
  
      // first - line
      const toStripeLine = document.querySelector('#line-toStripe-top');
      const stripeBtn = document.querySelector('#stripeBtn');
      
      const toQuickshopLineWrapper = document.querySelector('#line-toQuickshop');
      const toQuickshopLine = document.querySelector('#line-toQuickshop-top');

      const toQuickshopLine2Wrapper = document.querySelector('#line-toQuickshop2');
      const toQuickshopLine2 = document.querySelector('#line-toQuickshop2-top');

      const toQuickshopLine3Wrapper = document.querySelector('#line-toQuickshop3');
      const toQuickshopLine3 = document.querySelector('#line-toQuickshop3-top');

      const quickshopBtn = document.querySelector('#quickshopBtn');

      const linePayoutWrapper = document.querySelector('#line-payout');
      const linePayout = document.querySelector('#line-payout-top');

      const payoutWidget = document.querySelector('#payout-widget');
      toStripeLine.classList.add("h-24");
      setTimeout(() => {
        toStripeLine.classList.add("!top-24");
        
        setTimeout(() => {
          toStripeLine.classList.add("hidden");

          setTimeout(() => {
            stripeBtn.classList.add("!bg-[#5433ff]");
            stripeBtn.classList.add("!text-white");
            setTimeout(() => {
                setStripeBtnReacted(true);
                setTimeout(() => {
                    setMoveTheMoney(true);
                    setTimeout(() => {
                        setMoneyInWallet(true);
                        toQuickshopLineWrapper.classList.remove("!opacity-0");
                        toQuickshopLine2Wrapper.classList.remove("!opacity-0");
                        toQuickshopLine3Wrapper.classList.remove("!opacity-0");
                        quickshopBtn.classList.remove("!opacity-0");
                        setTimeout(() => {
                            toQuickshopLine.classList.add("w-24");
                            setTimeout(() => {
                                toQuickshopLine.classList.add("!left-24");
                                setTimeout(() => {
                                    toQuickshopLine.classList.add("hidden");
                                    toQuickshopLine2.classList.add("!bottom-0");
                                    setTimeout(() => {
                                        toQuickshopLine2.classList.remove("!bottom-0");
                                        toQuickshopLine2.classList.add("bottom-24");
                                        setTimeout(() => {
                                            toQuickshopLine2.classList.add("hidden")
                                            toQuickshopLine3.classList.add("w-12");
                                            setTimeout(() => {
                                                toQuickshopLine3.classList.add("left-12");
                                                linePayoutWrapper.classList.remove('!opacity-0');
                                                setTimeout(() => {
                                                    toQuickshopLine3.classList.add("hidden")
                                                    setTimeout(() => {
                                                        quickshopBtn.classList.add('!bg-purple-500');
                                                        quickshopBtn.classList.add('!text-white');
                                                        setTimeout(() => {
                                                          linePayout.classList.add('w-12');
                                                          setTimeout(() => {
                                                            linePayout.classList.add('!left-12');
                                                            payoutWidget.classList.add('!opacity-100');
                                                            payoutWidget.classList.add('!scale-100');
                                                            setTimeout(() => {
                                                              // reverse
                                                              payoutWidget.classList.remove('!scale-100');
                                                              payoutWidget.classList.remove('!opacity-100');
                                                              linePayout.classList.remove('!left-12');
                                                              setTimeout(() => {
                                                                linePayout.classList.remove('w-12');
                                                                setTimeout(() => {
                                                                  quickshopBtn.classList.remove('!bg-purple-500');
                                                                  quickshopBtn.classList.remove('!text-white');
                                                                  setTimeout(() => {
                                                                    toQuickshopLine3.classList.remove("hidden")
                                                                    setTimeout(() => {
                                                                      toQuickshopLine3.classList.remove("left-12");
                                                                      linePayoutWrapper.classList.add('!opacity-0');
                                                                      setTimeout(() => {
                                                                        toQuickshopLine2.classList.remove("hidden")
                                                                        toQuickshopLine3.classList.remove("w-12");
                                                                        setTimeout(() => {
                                                                          toQuickshopLine2.classList.add("!bottom-0");
                                                                          toQuickshopLine2.classList.remove("bottom-24");
                                                                          setTimeout(() => {
                                                                            toQuickshopLine.classList.remove("hidden");
                                                                            toQuickshopLine2.classList.remove("!bottom-0");
                                                                            setTimeout(() => {
                                                                              toQuickshopLine.classList.remove("!left-24");
                                                                              setTimeout(() => {
                                                                                toQuickshopLine.classList.remove("w-24");
                                                                                setTimeout(() => {
                                                                                  setMoneyInWallet(false);
                                                                                  toQuickshopLineWrapper.classList.add("!opacity-0");
                                                                                  toQuickshopLine2Wrapper.classList.add("!opacity-0");
                                                                                  toQuickshopLine3Wrapper.classList.add("!opacity-0");
                                                                                  quickshopBtn.classList.add("!opacity-0");
                                                                                  setTimeout(() => {
                                                                                    setMoveTheMoney(false);
                                                                                    setTimeout(() => {
                                                                                      setStripeBtnReacted(false);
                                                                                      setTimeout(() => {
                                                                                        stripeBtn.classList.remove("!bg-[#5433ff]");
                                                                                        stripeBtn.classList.remove("!text-white");
                                                                                        setTimeout(() => {
                                                                                          toStripeLine.classList.remove("hidden");
                                                                                          setTimeout(() => {
                                                                                            toStripeLine.classList.remove("!top-24");
                                                                                            setTimeout(() => {
                                                                                              toStripeLine.classList.remove("h-24");
                                                                                              setTimeout(() => {
                                                                                                setCheckoutBtnDisabled(false);
                                                                                                setTimeout(() => {
                                                                                                  animateWorks();
                                                                                                }, 500);
                                                                                              }, 250);
                                                                                            }, 250);
                                                                                          }, 250);
                                                                                        }, 250);
                                                                                      }, 250);
                                                                                    }, 250);
                                                                                  }, 250);
                                                                                }, 250);
                                                                              }, 250);
                                                                            }, 250);
                                                                          }, 250);
                                                                        }, 250);
                                                                      }, 250);
                                                                    }, 250);
                                                                  }, 250);
                                                                }, 250);
                                                              }, 250);
                                                            }, 5000);
                                                          }, 250);
                                                        }, 500);
                                                    }, 500);
                                                }, 250);
                                            }, 250);
                                        }, 250);
                                    }, 250);
                                }, 250);
                            }, 250);
                        }, 250);
                    }, 500);
                }, 500);
            }, 500);
          }, 250);
        }, 500);
      }, 250);
    };  

    useEffect(() => {
      animateWorks();
    }, []);

    return (
        <div className="card-center hidden md:block mt-5 w-164 h-82 items-normal justify-normal">
          <div>
            <button
              onClick={animateWorks}
              disabled={checkoutBtnDisabled}
              className={`${checkoutBtnDisabled ? "cursor-not-allowed pointer-events-none bg-white/50" : "cursor-pointer"} duration-150 bg-white text-black rounded-xl font-bold px-4 py-2 text-lg active:scale-90`}
            >
              Checkout
            </button>
            <div id="line-toStripe" className="duration-300 h-24 w-1 ml-13 bg-[#222]/50 overflow-hidden">
              <div id="line-toStripe-top" className="duration-300 bg-purple-500 w-full h-0 relative top-0"></div>
            </div>
            <button
              id="stripeBtn"
              className={`bg-white text-black cursor-not-allowed pointer-events-none duration-300 rounded-xl font-bold px-10 py-2 text-2xl active:scale-90`}
            >
                <FontAwesomeIcon icon={stripeBtnReacted ? faMoneyBill : faStripe} className={`${stripeBtnReacted ? "rotate-360" : "duration-300 rotate-0"} z-2 relative ${moveTheMoney ? "text-purple-500 duration-800 top-20" : "duration-300 top-0"} ${moneyInWallet ? "!duration-0 opacity-0" : "opacity-100"}`}  />
            </button>
            <button
                id="wallet"
                className={`${moneyInWallet ? "bg-white text-purple-500" : "bg-black text-transparent"} cursor-not-allowed pointer-events-none absolute top-56 left-0 duration-300 rounded-xl font-bold px-10 py-2 text-2xl active:scale-90`}
            >
                <FontAwesomeIcon icon={faWallet}/>
            </button>
            <div id="line-toQuickshop" className="duration-300 h-1 w-24 ml-26 mt-15 bg-[#222]/50 overflow-hidden opacity-100 !opacity-0">
              <div id="line-toQuickshop-top" className="duration-300 bg-purple-500 h-full w-0 relative left-0"></div>
            </div>
            <div id="line-toQuickshop2" className="duration-300 h-24 w-1 ml-49 -mt-25 bg-[#222]/50 overflow-hidden opacity-100 !opacity-0">
                <div id="line-toQuickshop2-top" className="duration-300 bg-purple-500 h-24 w-full relative -bottom-24"></div>
            </div>
            <div id="line-toQuickshop3" className="duration-300 h-1 w-24 ml-49 -mt-25 bg-[#222]/50 overflow-hidden opacity-100 !opacity-0">
                <div id="line-toQuickshop3-top" className="duration-300 bg-purple-500 h-full w-0 relative left-0"></div>
            </div>

            <button
                id="quickshopBtn"
                className={`bg-white text-black cursor-not-allowed pointer-events-none absolute top-30 left-62 duration-300 rounded-xl font-bold px-5 text-2xl active:scale-90 !opacity-0 opacity-100`}
            ><Image src="/logo-2.png" width={64} height={64} alt="quickshop logo"/></button>

            <div id="line-payout" className="duration-300 h-1 w-12 ml-88 -mt-1 bg-[#222]/50 overflow-hidden opacity-100 !opacity-0">
                <div id="line-payout-top" className="duration-300 bg-purple-500 h-full w-0 relative left-0"></div>
            </div>

            <div id="payout-widget" className="animate-pulse bg-[#111] border border-purple-500/50 p-5 w-72 h-32 absolute left-98 top-22 rounded-2xl opacity-0 duration-300">
              <h1 className="font-black text-lg text-purple-500">Bank • Money Received</h1>
              <h2 className="font-bold">quickshop • Payout no 123</h2>
              <h3 className="text-xl font-black text-purple-500">293.49 <FontAwesomeIcon icon={faDollarSign} className="spin-animation"/></h3>
            </div>
          </div>
        </div>
    );
}