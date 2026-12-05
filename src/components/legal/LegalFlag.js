"use client";

import { createContext, useContext } from "react";

const LegalFlag = createContext(false);

export function LegalFlagProvider({ published, children }) {
  return <LegalFlag.Provider value={published === true}>{children}</LegalFlag.Provider>;
}

export function useLegalPublished() {
  return useContext(LegalFlag);
}
