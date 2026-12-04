import { ViewTransition } from "react";

// Page transition (Phase 7, req 7.1). A template remounts on every navigation,
// so the enter and exit animations fire here (layouts persist and would not).
// React starts the browser View Transition only where the API exists; other
// browsers navigate normally. The CSS lives in app/globals.css.
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition enter="page-in" exit="page-out" default="none">
      {children}
    </ViewTransition>
  );
}
