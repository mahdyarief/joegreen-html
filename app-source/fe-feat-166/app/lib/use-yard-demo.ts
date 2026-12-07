import { useSyncExternalStore } from "react";
import { readYardDemo, readInitialYardDemo, saveYardDemo, subscribeYardDemo } from "~/lib/yard-configuration-demo";

/** Read the isolated demo store without importing a router-managed module. */
export function useYardDemo() {
  const records = useSyncExternalStore(subscribeYardDemo, readYardDemo, readInitialYardDemo);
  return { records, save: saveYardDemo };
}
