import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

export function usePowerSaver() {
  const [saving, set] = useState(false);
  useEffect(() => {
    let live = true, heard = false;
    const stop = listen<boolean>("system://saver", e => {
      heard = true;
      if (live) set(e.payload);
    });
    stop.then(() => invoke<boolean>("saving_power")).then(value => {
      if (live && !heard) set(value);
    }).catch(() => {});
    return () => { live = false; stop.then(fn => fn()).catch(() => {}); };
  }, []);
  return saving;
}
