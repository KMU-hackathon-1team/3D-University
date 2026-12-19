import { MapPin } from "lucide-react";
import { placePins } from "../../constants/placePins";
import type { PlaceCategory } from "../../types/place";

type Props = {
  name: string;
  category: PlaceCategory;
};

export default function PlaceMarker({ name, category }: Props) {
  const imageSrc = placePins[category];

  return (
    <div className="flex flex-col items-center gap-0">
      {imageSrc ? (
        <img
          src={imageSrc}
          alt=""
          draggable={false}
          className="h-16 w-16 select-none object-contain"
        />
      ) : (
        <MapPin size={60} className="text-[#39D65A]" aria-hidden="true" />
      )}

      <span className="max-w-[120px] truncate rounded-full bg-white px-2.5 py-1 font-noto text-[10px] font-medium text-[#453731] shadow-sm">
        {name}
      </span>
    </div>
  );
}
