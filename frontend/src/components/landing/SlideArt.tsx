import { Armchair, Bike, Check, Clock, MapPin, QrCode, ShoppingBag, UtensilsCrossed } from "lucide-react";

// The landing page's drawn scenes: small pictures of ordering with Servia, in
// white glass over a slide's colours. They stand in for dish photos until the
// restaurant uploads some. Decorative only (the slide's words say the same),
// so hidden from screen readers.

const glass = "rounded-[18px] bg-white/14 ring-1 ring-white/25 backdrop-blur-md";
const chip = "flex items-center gap-1.5 rounded-full bg-white/90 py-1 pr-3 pl-1 text-[11px] font-bold text-[#171614]";
const dot = "flex size-5 items-center justify-center rounded-full bg-[#171614] text-white";

/** A table with its QR code, and the phone that scanned it. */
export function TableArt() {
  return (
    <div aria-hidden className="relative flex size-[78%] items-center justify-center">
      <div className={`${glass} flex aspect-square w-[58%] flex-col items-center justify-center gap-3`}>
        <span className="flex aspect-square w-[52%] items-center justify-center rounded-2xl bg-white text-[#171614]">
          <QrCode className="size-[70%]" strokeWidth={1.6} />
        </span>
        <span className={chip}>
          <span className={dot}>
            <Armchair className="size-3" />
          </span>
          Table 7
        </span>
      </div>
      <span className={`${chip} absolute right-[2%] bottom-[10%]`}>
        <span className="flex size-5 items-center justify-center rounded-full bg-[#15803d] text-white">
          <Check className="size-3" />
        </span>
        Order sent to the kitchen
      </span>
    </div>
  );
}

/** A pick-up bag with its ticket: ready at a given time. */
export function PickupArt() {
  return (
    <div aria-hidden className="relative flex size-[78%] items-center justify-center">
      <div className={`${glass} flex aspect-[4/5] w-[48%] flex-col items-center justify-center gap-3`}>
        <ShoppingBag className="size-[42%] text-white" strokeWidth={1.4} />
        <span className={chip}>
          <span className={dot}>
            <Clock className="size-3" />
          </span>
          Ready at 12:40
        </span>
      </div>
      <span className={`${chip} absolute top-[12%] left-[4%]`}>
        <span className={dot}>
          <UtensilsCrossed className="size-3" />
        </span>
        Order SV-4821
      </span>
    </div>
  );
}

/** A rider on a dotted route to the door. */
export function DeliveryArt() {
  return (
    <div aria-hidden className="relative flex size-[78%] items-center justify-center">
      <svg viewBox="0 0 200 200" className="absolute inset-0 size-full text-white/60" fill="none">
        <path d="M30 160 C 70 150, 60 90, 110 90 S 160 50, 170 40" stroke="currentColor" strokeWidth="3" strokeDasharray="2 9" strokeLinecap="round" />
      </svg>
      <span className="absolute top-[14%] right-[8%] flex size-12 items-center justify-center rounded-full bg-white text-[#171614] shadow-pop">
        <MapPin className="size-6" />
      </span>
      <span className={`${glass} flex size-[34%] items-center justify-center rounded-full`}>
        <Bike className="size-[46%] text-white" strokeWidth={1.5} />
      </span>
      <span className={`${chip} absolute bottom-[8%] left-[2%]`}>
        <span className={dot}>
          <Bike className="size-3" />
        </span>
        On the way · 12 min
      </span>
    </div>
  );
}
