import type { MotorcycleCategory } from "../../types/motorcycle";
import { CategorySilhouette } from "./CategorySilhouette";

interface MotorcycleImageProps {
  src: string | null;
  alt: string;
  category: MotorcycleCategory;
  className?: string;
}

export function MotorcycleImage({
  src,
  alt,
  category,
  className = "",
}: MotorcycleImageProps) {
  return (
    <div
      className={`relative aspect-[4/3] w-full overflow-hidden bg-slate-900 ${className}`}
    >
      {src ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          className="h-full w-full object-cover"
        />
      ) : (
        <CategorySilhouette category={category} />
      )}
    </div>
  );
}
