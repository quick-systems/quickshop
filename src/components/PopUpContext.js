"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

const PopupContext = createContext();

export function PopupProvider({ children }) {
    const [isShown, setIsShown] = useState(false);
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [url, setUrl] = useState(null);
    const [urlText, setUrlText] = useState("");
    const [callback, setCallback] = useState(() => {});
    const [confirmText, setConfirmText] = useState("Okay");
    const [cancelText, setCancelText] = useState(null);
    const [destructive, setDestructive] = useState(false);

    const showPopup = useCallback((
        popupTitle,
        popupDescription,
        popupUrl = null,
        popupUrlText = null,
        cb = null,
        popupConfirmText = 'Okay',
        popupCancelText = null,
        // When true the confirm action is styled as destructive (red) and, with
        // a cancel present, sits on the LEFT while cancel takes the RIGHT - so a
        // reflex click on the right-hand button never deletes anything.
        popupDestructive = false
    ) => {
        setTitle(popupTitle);
        setDescription(popupDescription);
        setUrl(popupUrl);
        setUrlText(popupUrlText);
        setCallback(() => cb);
        setConfirmText(popupConfirmText);
        setCancelText(popupCancelText);
        setDestructive(popupDestructive);
        setIsShown(true);
    }, []);

    const hidePopup = useCallback(() => {
        setIsShown(false);
        setUrl(null);
        setUrlText("");
        setCancelText(null);
    }, []);

    const handleConfirm = () => {
        if (callback) callback();
        hidePopup();
    };

    useEffect(() => {
        if (!isShown) return;

        const handleKey = (event) => {
            if (event.key === "Escape") hidePopup();
        };

        document.addEventListener("keydown", handleKey);
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        return () => {
            document.removeEventListener("keydown", handleKey);
            document.body.style.overflow = previousOverflow;
        };
    }, [isShown, hidePopup]);

    const secondaryButton =
        "cursor-pointer rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-white/80 transition-colors duration-200 hover:border-white/25 hover:text-white";
    const dangerButton =
        "cursor-pointer rounded-xl bg-red-500 px-4 py-2 text-sm font-bold text-white transition-colors duration-200 hover:bg-red-600";
    const purpleButton =
        "cursor-pointer rounded-xl bg-purple px-4 py-2 text-sm font-bold text-white transition-colors duration-200 hover:bg-purple-500";

    const contextValue = useMemo(() => ({ showPopup }), [showPopup]);

    return (
        <PopupContext.Provider value={contextValue}>
            {children}
            <div
                onClick={hidePopup}
                className={`fixed inset-0 z-[9999] flex items-center justify-center p-6 duration-300 ${
                    isShown
                        ? "pointer-events-auto bg-black/70 opacity-100 backdrop-blur-md"
                        : "pointer-events-none bg-black/0 opacity-0 backdrop-blur-none"
                }`}
            >
                <div
                    role="dialog"
                    aria-modal="true"
                    onClick={(event) => event.stopPropagation()}
                    className={`w-full max-w-sm rounded-2xl border border-white/10 bg-[#0d0d0f] p-6 shadow-2xl duration-300 ease-out ${
                        isShown ? "translate-y-0 scale-100 opacity-100" : "translate-y-2 scale-95 opacity-0"
                    }`}
                >
                    <h2 className="text-xl font-bold text-white" dangerouslySetInnerHTML={{ __html: title }} />
                    <div
                        className="mt-3 text-base font-medium text-white/60 [&_b]:font-bold [&_b]:text-white"
                        dangerouslySetInnerHTML={{ __html: description }}
                    />
                    <div className="mt-6 flex flex-wrap justify-end gap-2">
                        {destructive ? (
                            // Destructive: red confirm sits LEFT, cancel takes the
                            // right-most spot so a reflex click never deletes.
                            <>
                                <button onClick={handleConfirm} className={dangerButton}>
                                    {confirmText}
                                </button>
                                {cancelText && (
                                    <button onClick={hidePopup} className={secondaryButton}>
                                        {cancelText}
                                    </button>
                                )}
                            </>
                        ) : (
                            <>
                                {cancelText && (
                                    <button onClick={hidePopup} className={secondaryButton}>
                                        {cancelText}
                                    </button>
                                )}
                                {url && urlText && (
                                    <button onClick={() => { window.location.href = url; }} className={secondaryButton}>
                                        {urlText}
                                    </button>
                                )}
                                <button onClick={handleConfirm} className={purpleButton}>
                                    {confirmText}
                                </button>
                            </>
                        )}
                    </div>
                </div>
            </div>
        </PopupContext.Provider>
    );
}

export function usePopup() {
    return useContext(PopupContext);
}
