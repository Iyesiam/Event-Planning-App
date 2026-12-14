"use client";

import { useEffect, useState } from "react";
import { Banknote, Bike, CircleCheck, Clock, Link2, MapPin, Phone, Plus, Ruler, Store, Trash2 } from "lucide-react";
import { MapPicker } from "@/components/map/MapPicker";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { PhotoField } from "@/components/ui/PhotoField";
import { FormSkeleton } from "@/components/ui/Skeleton";
import { ToggleRow } from "@/components/ui/Toggle";
import { useToast } from "@/components/ui/Toast";
import { api, errorMessage } from "@/lib/api";
import type { AdminBranch, PhotoValue } from "@/lib/admin";
import { locate, placeName } from "@/lib/map";
import type { Fix } from "@/lib/map";
import type { Hours } from "@/lib/shop";
import { HoursEditor } from "./HoursEditor";

type Point = { latitude: number; longitude: number };
type Form = {
  name: string;
  slug: string;
  address: string;
  phone: string;
  point: Point | null;
  dineIn: boolean;
  pickup: boolean;
  delivery: boolean;
  deliveryRadiusKm: string;
  deliveryFee: string;
  deliveryMinOrder: string;
  prepMinutes: string;
  photo: PhotoValue;
  hours: Hours;
};

const KIGALI: Point = { latitude: -1.944072, longitude: 30.061885 };
const EVERY_DAY: Hours = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, opens: "08:00", closes: "22:00" }));
const EMPTY: Form = { name: "", slug: "", address: "", phone: "", point: null, dineIn: true, pickup: true, delivery: false, deliveryRadiusKm: "5", deliveryFee: "1000", deliveryMinOrder: "0", prepMinutes: "20", photo: null, hours: EVERY_DAY };

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-card border border-line p-4 sm:p-5">
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

const fromBranch = (b: AdminBranch): Form => ({
  name: b.name,
  slug: b.slug,
  address: b.address ?? "",
  phone: b.phone ?? "",
  point: b.latitude != null && b.longitude != null ? { latitude: b.latitude, longitude: b.longitude } : null,
  dineIn: b.dineIn,
  pickup: b.pickup,
  delivery: b.delivery,
  deliveryRadiusKm: b.deliveryRadiusKm != null ? String(b.deliveryRadiusKm) : "",
  deliveryFee: String(b.deliveryFee),
  deliveryMinOrder: String(b.deliveryMinOrder),
  prepMinutes: String(b.prepMinutes),
  photo: b.photoKey && b.photoUrl ? { id: b.photoKey, url: b.photoUrl } : null,
  hours: b.hours,
});

/**
 * One form to add a branch or edit one: who and where it is (a pin on the
 * map, needed for delivery), how customers can order there, delivery's
 * reach and fee, and its opening hours.
 */
export function BranchForm({ open, branchId, onClose, onSaved }: { open: boolean; branchId?: number; onClose: () => void; onSaved: (b: AdminBranch) => void }) {
  const toast = useToast();
  const [form, setForm] = useState<Form>(EMPTY);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fix, setFix] = useState<Fix | null>(null);
  const [locating, setLocating] = useState(false);
  const [mapKey, setMapKey] = useState(0);

  useEffect(() => {
    if (!open) return;
    setError("");
    setFix(null);
    setMapKey((k) => k + 1);
    if (!branchId) return setForm(EMPTY);
    setLoading(true);
    api<{ branch: AdminBranch }>(`/admin/branches/${branchId}`)
      .then((r) => setForm(fromBranch(r.branch)))
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false));
  }, [open, branchId]);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  const pin = (p: Point) => {
    set("point", p);
    // fill an empty address from the map
    if (!form.address) placeName(p.latitude, p.longitude).then((name) => name && setForm((f) => (f.address ? f : { ...f, address: name })));
  };

  const findMe = async () => {
    setLocating(true);
    try {
      const f = await locate();
      setFix(f);
      pin({ latitude: f.latitude, longitude: f.longitude });
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLocating(false);
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = {
        name: form.name,
        slug: form.slug || undefined,
        address: form.address,
        phone: form.phone,
        latitude: form.point?.latitude ?? null,
        longitude: form.point?.longitude ?? null,
        dineIn: form.dineIn,
        pickup: form.pickup,
        delivery: form.delivery,
        deliveryRadiusKm: form.deliveryRadiusKm || null,
        deliveryFee: form.deliveryFee || 0,
        deliveryMinOrder: form.deliveryMinOrder || 0,
        prepMinutes: Number(form.prepMinutes) || 20,
        hours: form.hours,
        photo: form.photo ? { id: form.photo.id, claimToken: form.photo.claimToken } : null,
      };
      const r = branchId
        ? await api<{ message: string; branch: AdminBranch }>(`/admin/branches/${branchId}`, { method: "PUT", body })
        : await api<{ message: string; branch: AdminBranch }>("/admin/branches", { method: "POST", body });
      toast.success(r.message);
      onSaved(r.branch);
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} icon={Store} title={branchId ? `Edit ${form.name || "the branch"}` : "Add a branch"} description="Customers choose a branch, then order there." size="lg" locked={busy}>
      {loading ? (
        <FormSkeleton label="Loading the branch" fields={6} />
      ) : (
        <form onSubmit={save} className="space-y-4">
          <Section title="The branch">
            <PhotoField label="Photo" value={form.photo} onChange={(v) => set("photo", v)} hint="Shown on the card customers pick the branch from. Wide photos look best." />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="Name" icon={Store} value={form.name} onChange={(e) => set("name", e.target.value)} required minLength={2} maxLength={100} placeholder="e.g. Kimihurura" />
              <TextField label="Web address name" icon={Link2} value={form.slug} onChange={(e) => set("slug", e.target.value.toLowerCase())} maxLength={100} optional hint="Made from the name when left empty" placeholder="kimihurura" />
              <TextField label="Phone" icon={Phone} type="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} optional placeholder="078 000 0000" />
              <TextField label="Usual preparation time (minutes)" icon={Clock} type="number" min={1} max={240} value={form.prepMinutes} onChange={(e) => set("prepMinutes", e.target.value)} required />
            </div>
          </Section>

          <Section title="Where it is" hint="Move the map until the pin sits on the branch. Delivery needs it.">
            <MapPicker key={mapKey} center={form.point ?? KIGALI} fix={fix} onLocate={findMe} locating={locating} onChange={(p, byHand) => byHand && pin(p)} className="h-64 rounded-panel" />
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <p className="text-muted tabular-nums">{form.point ? `Pinned at ${form.point.latitude.toFixed(5)}, ${form.point.longitude.toFixed(5)}` : "Not on the map yet"}</p>
              {form.point && (
                <Button type="button" variant="ghost" size="sm" icon={Trash2} onClick={() => set("point", null)}>
                  Take the pin off
                </Button>
              )}
            </div>
            <TextField label="Address" icon={MapPin} value={form.address} onChange={(e) => set("address", e.target.value)} maxLength={255} optional placeholder="KG 7 Ave, Kimihurura" />
          </Section>

          <Section title="How customers order here" hint="At least one.">
            <div className="grid gap-3 sm:grid-cols-3">
              <ToggleRow state={form.dineIn ? "on" : "off"} onChange={() => set("dineIn", !form.dineIn)} label="At the table" hint="QR codes on the tables" />
              <ToggleRow state={form.pickup ? "on" : "off"} onChange={() => set("pickup", !form.pickup)} label="Pick-up" hint="Order ahead, collect" />
              <ToggleRow state={form.delivery ? "on" : "off"} onChange={() => set("delivery", !form.delivery)} label="Delivery" hint="Riders bring it" />
            </div>
            {form.delivery && (
              <div className="grid gap-4 sm:grid-cols-3">
                <TextField label="Delivers up to (km)" icon={Ruler} type="number" min={0.1} max={100} step={0.1} value={form.deliveryRadiusKm} onChange={(e) => set("deliveryRadiusKm", e.target.value)} required />
                <TextField label="Delivery fee (RWF)" icon={Bike} type="number" min={0} step={100} value={form.deliveryFee} onChange={(e) => set("deliveryFee", e.target.value)} required />
                <TextField label="Smallest order (RWF)" icon={Banknote} type="number" min={0} step={500} value={form.deliveryMinOrder} onChange={(e) => set("deliveryMinOrder", e.target.value)} hint="0: any order" />
              </div>
            )}
          </Section>

          <Section title="Opening hours" hint="Local time. An opening that closes before it opens runs past midnight.">
            <HoursEditor value={form.hours} onChange={(v) => set("hours", v)} />
          </Section>

          {error && <p className="text-sm font-medium text-danger">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" icon={branchId ? CircleCheck : Plus} loading={busy}>
              {branchId ? "Save" : "Add branch"}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
