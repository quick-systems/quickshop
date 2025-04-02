"use client";

import { createContext, useContext, useState, useEffect } from "react";

const PopupContext = createContext();

export function PopupProvider({ children }) {
    const [isShown, setIsShown] = useState(false);
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");

    const showPopup = (popupTitle, popupDescription) => {
        setTitle(popupTitle);
        setDescription(popupDescription);
        setIsShown(true);
    };

    const hidePopup = () => {
        setIsShown(false);
    };

    return (
        <PopupContext.Provider value={{ showPopup }}>
            {children}
            <div className={`${isShown ? "opacity-100 scale-100 blur-none" : "opacity-0 scale-0 blur-xl"} duration-300 fixed inset-0 flex items-center justify-center bg-black/50 backdrop-blur-xl z-[9999]`}>
                <div className={`bg-[#11111175] border border-[#22222275] p-6 rounded-4xl shadow-lg max-w-sm w-full`}>
                    <h2 className="text-2xl font-bold mb-2">{title}</h2>
                    <p className="text-lg mb-4">{description}</p>
                    <button
                        onClick={hidePopup}
                        className="cursor-pointer bg-purple-500 font-bold text-white px-4 py-2 rounded-2xl hover:scale-110 duration-300"
                    >
                        Okay
                    </button>
                </div>
            </div>
        </PopupContext.Provider>
    );
}

export function usePopup() {
    return useContext(PopupContext);
}
