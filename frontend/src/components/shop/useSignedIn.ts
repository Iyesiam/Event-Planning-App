"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Me } from "@/lib/types";

/**
 * Who is signed in on a customer page, if anyone: these pages never ask for
 * a sign-in, they only fill in a known customer's name and phone.
 * undefined while checking, null for nobody.
 */
export function useSignedIn() {
  const [user, setUser] = useState<Me | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    api<{ user: Me }>("/auth/me", { quiet: true })
      .then((r) => alive && setUser(r.user))
      .catch(() => alive && setUser(null));
    return () => {
      alive = false;
    };
  }, []);
  return user;
}
