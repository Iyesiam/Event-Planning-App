import { Ambulance, Check, MapPin, ShieldAlert } from "lucide-react";

/**
 * The panel beside the login and sign-up forms: a report as it is worked,
 * drawn in the site's colours. Swap the background for a photo (public/images
 * with next/image) once the site has its own.
 */
export function AuthArt() {
  const steps = [
    { label: "Report received", at: "14:02", done: true },
    { label: "Help on the way", at: "14:05", done: true },
    { label: "Help at the scene", at: "14:17", done: true },
    { label: "Scene cleared", at: "", done: false },
  ];
  return (
    <div
      className="relative hidden h-[640px] max-h-[calc(100dvh-3rem)] min-h-[560px] overflow-hidden rounded-[24px] bg-night md:block"
      style={{
        background: "radial-gradient(110% 80% at 15% 10%, #e5480f 0%, transparent 55%), radial-gradient(100% 80% at 90% 70%, #1aa3f0 0%, transparent 60%), #10182a",
      }}
    >
      {/* a report, drawn: where it happened, who is coming, how far they got */}
      <div className="absolute inset-x-10 top-14 space-y-3" aria-hidden>
        <div className="flex items-center gap-3 rounded-[20px] bg-white/14 p-3.5 ring-1 ring-white/25 backdrop-blur-md">
          <span className="flex size-10 items-center justify-center rounded-full bg-white text-[#e5480f]">
            <MapPin className="size-5" />
          </span>
          <span>
            <span className="block text-sm font-semibold text-white">Motorcycle · Nyabugogo</span>
            <span className="block text-xs text-white/70">RA7XK2M9 · someone hurt</span>
          </span>
        </div>
        <div className="flex gap-2">
          {[
            { icon: ShieldAlert, name: "Police" },
            { icon: Ambulance, name: "Ambulance" },
          ].map((s) => (
            <span key={s.name} className="flex flex-1 items-center gap-2 rounded-full bg-white/14 py-1.5 pr-3 pl-1.5 text-xs font-semibold text-white ring-1 ring-white/25 backdrop-blur-md">
              <span className="flex size-7 items-center justify-center rounded-full bg-white/20">
                <s.icon className="size-3.5" />
              </span>
              {s.name}
              <span className="ml-auto size-2 rounded-full bg-[#6ee7a0]" />
            </span>
          ))}
        </div>
        <ol className="space-y-2.5 rounded-[20px] bg-black/25 p-4 ring-1 ring-white/15 backdrop-blur-md">
          {steps.map((s) => (
            <li key={s.label} className="flex items-center gap-3 text-sm">
              <span className={`flex size-6 items-center justify-center rounded-full ${s.done ? "bg-[#6ee7a0] text-[#0f3d26]" : "bg-white/20"}`}>
                {s.done && <Check className="size-3.5" strokeWidth={3} />}
              </span>
              <span className={s.done ? "font-semibold text-white" : "text-white/60"}>{s.label}</span>
              <span className="ml-auto text-xs text-white/60 tabular-nums">{s.at}</span>
            </li>
          ))}
        </ol>
      </div>
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-night via-night/70 to-transparent p-8 pt-28">
        <p className="text-3xl leading-tight font-semibold tracking-tight text-white">Every accident, answered.</p>
        <p className="mt-2 max-w-xs text-sm leading-relaxed text-white/75">Services work their reports here. Reporters with an account keep theirs together.</p>
      </div>
    </div>
  );
}
