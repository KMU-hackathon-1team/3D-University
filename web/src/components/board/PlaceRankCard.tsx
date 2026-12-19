import { Link } from "react-router-dom";
import { Crown, TrendingUp } from "lucide-react";
import { placeCategories } from "../../constants/placeCategories";
import type { Place } from "../../types/place";

type Props = {
  place: Place;
  rank: number;
};

export default function PlaceRankCard({ place, rank }: Props) {
  const { Icon } = placeCategories[place.category];
  const isSenior = place.badge === "senior";

  return (
    <Link
      to={`/places/${place.id}`}
      className="flex min-h-[82px] items-center gap-3 rounded-[20px] bg-white px-4 py-3 transition-transform active:scale-[0.98] motion-reduce:transform-none focus-visible:outline-2"
    >
      <span
        className={`w-4 shrink-0 text-center text-lg font-bold ${
          rank <= 2 ? "text-[#BD9D49]" : "text-[#8E827A]"
        }`}
      >
        {rank}
      </span>

      <div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[#ECFDF1]">
        <Icon size={25} strokeWidth={1.8} aria-hidden="true" />

        {place.imageUrl && (
          <img
            src={place.imageUrl}
            alt=""
            loading="lazy"
            onError={(e) => {
              e.currentTarget.style.display = "none";
            }}
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-1">
          <h2 className="min-w-0 font-noto text-[15px] font-bold leading-snug">
            {place.name}
          </h2>

          {place.badge && (
            <span
              className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-1 text-[9px] font-medium ${
                isSenior
                  ? "bg-[#9BF0B0] text-[#347447]"
                  : "bg-[#FCE0E5] text-[#AC6876]"
              }`}
            >
              {isSenior ? (
                <Crown size={11} aria-hidden="true" />
              ) : (
                <TrendingUp size={11} aria-hidden="true" />
              )}

              {isSenior ? "선배 픽" : "요즘 뜨는"}
            </span>
          )}
        </div>

        <p className="mt-1 truncate text-[11px] text-[#948B84]">
          {place.description}
        </p>

        <p className="mt-1 text-[10px] text-[#948B84]">
          추천 {place.recommendationCount} · {place.updatedLabel}
        </p>
      </div>
    </Link>
  );
}
