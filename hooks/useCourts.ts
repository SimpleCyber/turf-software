import { useEffect, useState } from "react";
import { Court } from "@/types/firebase";
import { subscribeToCourts } from "@/services/courtService";

export function useCourts() {
  const [courts, setCourts] = useState<Court[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = subscribeToCourts((updated) => {
      setCourts(updated);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  return { courts, loading };
}
