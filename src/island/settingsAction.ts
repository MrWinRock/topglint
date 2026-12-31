import { createContext, useContext } from "react";
import { openSettings } from "../ipc/settings";

export const DismissIsland = createContext<() => void>(() => {});

/** Release the notch before Windows restores and focuses Settings. */
export function useIslandSettings() {
  const dismiss = useContext(DismissIsland);
  return () => {
    dismiss();
    return openSettings();
  };
}
