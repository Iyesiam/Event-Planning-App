"use client";

import { useCallback, useEffect, useState } from "react";
import { CirclePause, CirclePlay } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { api, errorMessage } from "@/lib/api";
import { timeInWords } from "@/lib/hours";
import type { BranchState } from "@/lib/shop";

const CHOICES = [15, 30, 60, 120];

/**
 * In a rush: stop new orders at the branch for a while, or take them again.
 * Customers see "busy" and when it takes orders again; orders already in
 * keep going.
 */
export function PauseControl({ branchId, branchName }: { branchId: number; branchName: string | null }) {
  const toast = useToast();
  const [state, setState] = useState<BranchState | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<{ branch: { state: BranchState } }>(`/admin/branches/${branchId}`, { quiet: true })
      .then((r) => setState(r.branch.state))
      .catch(() => setState(null));
  }, [branchId]);

  useEffect(() => {
    load();
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, [load]);

  const pause = async (minutes: number) => {
    setBusy(true);
    try {
      const r = await api<{ message: string; branch: { state: BranchState } }>(`/admin/branches/${branchId}/pause`, { method: "PUT", body: { minutes } });
      setState(r.branch.state);
      toast.success(r.message);
      setOpen(false);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (!state) return null;
  if (state.paused && state.pausedUntil) {
    return (
      <Button variant="secondary" icon={CirclePlay} onClick={() => pause(0)} loading={busy} title={`Paused until ${timeInWords(state.pausedUntil)}`}>
        Take orders again
      </Button>
    );
  }
  return (
    <>
      <Button variant="secondary" icon={CirclePause} onClick={() => setOpen(true)}>
        Pause orders
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} icon={CirclePause} title={`Pause new orders at ${branchName ?? "the branch"}?`} description="Customers see that you are busy and when you take orders again. Orders already in keep going." size="sm">
        <div className="grid grid-cols-2 gap-2">
          {CHOICES.map((m) => (
            <Button key={m} variant="secondary" disabled={busy} onClick={() => pause(m)}>
              {m < 60 ? `${m} minutes` : `${m / 60} hour${m === 60 ? "" : "s"}`}
            </Button>
          ))}
        </div>
      </Modal>
    </>
  );
}
