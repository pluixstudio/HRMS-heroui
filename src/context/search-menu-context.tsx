"use client";

import * as React from "react";

type SearchMenuContextValue = {
  open: boolean;
  setOpen: (v: boolean) => void;
  toggle: () => void;
};

const SearchMenuContext = React.createContext<SearchMenuContextValue | null>(
  null
);

export function SearchMenuProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false);

  const toggle = React.useCallback(() => setOpen((o) => !o), []);

  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <SearchMenuContext.Provider value={{ open, setOpen, toggle }}>
      {children}
    </SearchMenuContext.Provider>
  );
}

export function useSearchMenu() {
  const ctx = React.useContext(SearchMenuContext);
  if (!ctx) {
    throw new Error("useSearchMenu must be used within SearchMenuProvider");
  }
  return ctx;
}
