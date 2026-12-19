import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
import MapHeader from "../components/map/MapHeader";
import PlaceFilterBar from "../components/common/PlaceFilterBar";
import { getOnboardingProfile } from "../utils/onboarding";
import type { PlaceFilter } from "../types/place";
import rabbitFace from "../assets/images/rabbit-face.png";
import catFace from "../assets/images/cat-face.png";

export default function MapPage() {
  const [profile] = useState(getOnboardingProfile);
  const [filter, setFilter] = useState<PlaceFilter | null>(null);

  const navigate = useNavigate();

  const avatarSrc = profile?.character === "cat" ? catFace : rabbitFace;

  return (
    <section className="relative isolate h-full overflow-hidden bg-[#E7F3F8] font-noto text-[#453731]">
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 pt-4">
        <div className="pointer-events-auto px-4">
          <MapHeader
            nickname={profile?.name ?? "닉네임"}
            avatarSrc={avatarSrc}
            points={1240}
          />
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
        onClick={() => navigate("/places/report")}
        className="absolute right-5 bottom-5 z-10 flex h-11 cursor-pointer touch-manipulation items-center gap-1.5 rounded-full bg-[#91F4A6] px-5 font-jua text-base text-[#245D31] transition duration-150 hover:bg-[#79EE94] hover:shadow-md motion-safe:hover:-translate-y-0.5 motion-safe:active:translate-y-0 motion-safe:active:scale-95 focus-visible:outline-2"
      >
        <Plus size={20} strokeWidth={2} aria-hidden="true" />
        명소 제보
      </button>
    </section>
  );
}
