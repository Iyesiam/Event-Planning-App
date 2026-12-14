  "use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

export type BranchOption = { id: number; name: string; isActive: boolean };

/** Every branch, for pickers (staff who may read them); empty when this person may not. */
export function useBranchList() {
  const [branches, setBranches] = useState<BranchOption[]>([]);
  useEffect(() => {
    api<{ branches: BranchOption[] }>("/admin/branches?limit=100")
      .then((r) => setBranches(r.branches))
      .catch(() => setBranches([]));
  }, []);
  return branches;
}
