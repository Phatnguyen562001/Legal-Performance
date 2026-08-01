import { useEffect, useState } from "react";

/* =========================================================================
   DATABASE STORAGE HOOK
   ========================================================================= */

const saveQueues = new Map();

function queueSave(key, value) {
  const previous = saveQueues.get(key) || Promise.resolve();
  const next = previous
    .catch(() => {})
    .then(async () => {
      const response = await fetch(`/api/storage?key=${encodeURIComponent(key)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ value }),
      });
      if (!response.ok) throw new Error(`Unable to save ${key}`);
    })
    .catch((error) => console.error(error));
  saveQueues.set(key, next);
}

export function useDatabaseStorage(key, initialValue) {
  const [value, setValue] = useState(initialValue);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    async function restore() {
      try {
        const response = await fetch(`/api/storage?key=${encodeURIComponent(key)}`, { signal: controller.signal });
        if (!response.ok) throw new Error(`Unable to restore ${key}`);
        const result = await response.json();
        if (result.found) setValue(result.value);
        setHydrated(true);
      } catch (error) {
        if (error.name !== "AbortError") console.error(error);
      }
    }

    restore();
    return () => controller.abort();
  }, [key]);

  useEffect(() => {
    if (!hydrated) return undefined;
    const timer = window.setTimeout(() => queueSave(key, value), 150);
    return () => window.clearTimeout(timer);
  }, [hydrated, key, value]);

  return [value, setValue];
}
