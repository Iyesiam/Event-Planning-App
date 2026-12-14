import { CategoryIcon } from "@/components/ui/CategoryIcon";

/** The dish's photo in its circle, or its category's icon. */
export function DishThumb({ dish, icon, size = "size-11" }: { dish: { photoUrl: string | null }; icon?: string | null; size?: string }) {
  return (
    <span className={`flex ${size} shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-soft text-brand-strong`}>
      {dish.photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={dish.photoUrl} alt="" className="size-full object-cover" loading="lazy" />
      ) : (
        <CategoryIcon name={icon} className="size-5" />
      )}
    </span>
  );
}
