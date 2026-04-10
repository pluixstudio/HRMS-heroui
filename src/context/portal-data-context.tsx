"use client";

import * as React from "react";

export type PortalDataMode = "empty" | "populated";

type PortalDataContextValue = {
  dataMode: PortalDataMode;
  setDataMode: (mode: PortalDataMode) => void;
  toggleDataMode: () => void;
};

const PortalDataContext = React.createContext<PortalDataContextValue | null>(
  null
);

const STORAGE_KEY = "hrms-portal-data-mode";

export function PortalDataProvider({ children }: { children: React.ReactNode }) {
  const [dataMode, setDataModeState] = React.useState<PortalDataMode>("empty");

  React.useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY) as PortalDataMode | null;
      if (stored === "empty" || stored === "populated") {
        setDataModeState(stored);
      }
    } catch {
      /* ignore */
    }
  }, []);

  const setDataMode = React.useCallback((mode: PortalDataMode) => {
    setDataModeState(mode);
    try {
      localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      /* ignore */
    }
  }, []);

  const toggleDataMode = React.useCallback(() => {
    setDataModeState((prev) => {
      const next = prev === "empty" ? "populated" : "empty";
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  return (
    <PortalDataContext.Provider
      value={{ dataMode, setDataMode, toggleDataMode }}
    >
      {children}
    </PortalDataContext.Provider>
  );
}

export function usePortalData() {
  const ctx = React.useContext(PortalDataContext);
  if (!ctx) {
    throw new Error("usePortalData must be used within PortalDataProvider");
  }
  return ctx;
}
