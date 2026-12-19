import { useState } from "react";
import { Plus } from "lucide-react";
import MapHeader from "../components/map/MapHeader";
import PlaceFilterBar from "../components/common/PlaceFilterBar";
import type { PlaceFilter } from "../types/place";

export default function MapPage() {
  const [filter, setFilter] = useState<PlaceFilter | null>(null);

  return (
    <section className="relative isolate h-full overflow-hidden bg-[#E7F3F8] font-noto text-[#453731]">
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 pt-4">
        <div className="pointer-events-auto px-4">
          <MapHeader nickname="닉네임" points={1240} />
        </div>

        <div className="pointer-events-auto mt-2 px-4">
          <PlaceFilterBar
            selected={filter}
            onChange={(next) => setFilter(filter === next ? null : next)}
            variant="map"
          />
        </div>
      </div>

      <button
        type="button"
        disabled
        className="absolute right-5 bottom-5 z-10 flex h-11 items-center gap-1.5 rounded-full bg-[#91F4A6] px-5 font-jua text-base text-[#245D31]"
      >
        <Plus size={20} strokeWidth={2} aria-hidden="true" />
        명소 제보
      </button>
    </section>
  );
}
