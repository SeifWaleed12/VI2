"use client";

import { useEffect, useState } from "react";
import { getDistricts } from "@/lib/medusa";
import type { District } from "@/types/shipping";

// Suggestions for the area field. Without them (loading, or an outage) the
// customer types the area as before.
export function useDistricts(governorate: string) {
  const [loaded, setLoaded] = useState<{ governorate: string; districts: District[] }>();
  useEffect(() => {
    if (!governorate) return;
    let active = true;
    getDistricts(governorate).then(
      (districts) => { if (active) setLoaded({ governorate, districts }); },
      () => {},
    );
    return () => { active = false; };
  }, [governorate]);
  return loaded?.governorate === governorate ? loaded.districts : NONE;
}

const NONE: District[] = [];
