"use client";

import { createContext, useCallback, useContext, useId, useMemo, useState } from "react";

import Dialog from "@/components/Dialog";
import { useT } from "@/components/i18n/I18nProvider";
import { dangerSolidButton, primaryButton, secondaryButton } from "@/components/dash/ui";
import { popupParts } from "@/lib/popup-text";

const PopupContext = createContext();

function PopupText({ value }) {
    return popupParts(value).map((part, index) => (part.bold ? <b key={index}>{part.text}</b> : <span key={index}>{part.text}</span>));
}

export function PopupProvider({ children }) {
    const t = useT();
    const titleId = useId();
    const bodyId = useId();
    const [isShown, setIsShown] = useState(false);
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [url, setUrl] = useState(null);
    const [urlText, setUrlText] = useState("");
    const [callback, setCallback] = useState(() => {});
    const [confirmText, setConfirmText] = useState(null);
    const [cancelText, setCancelText] = useState(null);
    const [destructive, setDestructive] = useState(false);

    const showPopup = useCallback((
        popupTitle,
        popupDescription,
        popupUrl = null,
        popupUrlText = null,
        cb = null,
        popupConfirmText = null,
        popupCancelText = null,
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

    const contextValue = useMemo(() => ({ showPopup }), [showPopup]);

    return (
        <PopupContext.Provider value={contextValue}>
            {children}
            <Dialog open={isShown} onClose={hidePopup} labelledBy={titleId} describedBy={bodyId} className="max-w-md">
                <h2 id={titleId} className="text-lg font-bold text-white"><PopupText value={title} /></h2>
                <div
                    id={bodyId}
                    className="mt-2 text-sm font-medium text-white/60 [&_b]:font-bold [&_b]:text-white"
                >
                    <PopupText value={description} />
                </div>
                <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    {cancelText && (
                        <button type="button" onClick={hidePopup} className={secondaryButton}>
                            {cancelText}
                        </button>
                    )}
                    {!destructive && url && urlText && (
                        <button type="button" onClick={() => { window.location.href = url; }} className={secondaryButton}>
                            {urlText}
                        </button>
                    )}
                    <button type="button" onClick={handleConfirm} className={`${destructive ? dangerSolidButton : primaryButton} qs-press`}>
                        {confirmText ?? t("Okay")}
                    </button>
                </div>
            </Dialog>
        </PopupContext.Provider>
    );
}

export function usePopup() {
    return useContext(PopupContext);
}
