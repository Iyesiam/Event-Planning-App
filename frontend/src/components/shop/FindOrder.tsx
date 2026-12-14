"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Hash, Info, Phone, Search, TriangleAlert } from "lucide-react";
import { Card, CardHeader, Note } from "@/components/ui/Card";
import { TextField } from "@/components/ui/Field";
import { IconCircle } from "@/components/ui/IconCircle";
import { ApiError, api, errorMessage } from "@/lib/api";

const REFERENCE = /^SV[A-HJ-NP-Z2-9]{6}$/;

/** "sv 7k3-m9q" → "SV7K3M9Q"; the six characters alone get their "SV". */
export function cleanReference(value: string) {
  const plain = value.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return plain.length === 6 && !plain.startsWith("SV") ? `SV${plain}` : plain;
}

/** For someone who lost their order's link: its reference and the phone number given with it open it again. */
export function FindOrder() {
  const router = useRouter();
  const [reference, setReference] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ref = cleanReference(reference);
  const ready = REFERENCE.test(ref) && phone.replace(/\D/g, "").length >= 7;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    setBusy(true);
    setError(null);
    try {
      const { key } = await api<{ key: string }>("/public/orders/find", { method: "POST", body: { reference: ref, phone } });
      router.push(`/o/${key}`);
    } catch (err) {
      setError(err instanceof ApiError && err.status === 0 ? "No connection. Try again when you are back online." : errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 pt-6 sm:pt-10">
      <Card className="animate-rise p-5 sm:p-6">
        <CardHeader icon={Search} title="Find your order" hint="Its reference starts with SV; use the phone number you ordered with." />
        <form onSubmit={submit} noValidate className="mt-5 space-y-4">
          {error && (
            <Note icon={TriangleAlert} tone="danger">
              {error}
            </Note>
          )}
          <TextField
            label="Reference"
            icon={Hash}
            placeholder="SV7K3M9Q"
            value={reference}
            onChange={(e) => setReference(e.target.value.toUpperCase())}
            autoCapitalize="characters"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            maxLength={12}
            className="h-14 text-lg font-semibold tracking-[0.14em] uppercase"
            required
          />
          <TextField label="Phone number" icon={Phone} type="tel" inputMode="tel" autoComplete="tel" placeholder="078…" value={phone} onChange={(e) => setPhone(e.target.value)} className="h-14 text-lg" required />
          <button type="submit" disabled={!ready || busy} className="flex h-14 w-full items-center justify-center gap-2.5 rounded-full bg-brand text-base font-semibold text-on-brand shadow-pop active:scale-[0.98] disabled:opacity-45 disabled:shadow-none">
            <IconCircle icon={Search} size="md" tone="inherit" /> {busy ? "Looking…" : "Open my order"}
          </button>
        </form>
      </Card>
      <Note icon={Info} className="mt-4">
        Ordered at a table without a phone number? Ask your waiter: they see your order on their board.
      </Note>
    </div>
  );
}
