import { useState } from "react";
import { ChevronRight, Search } from "lucide-react";
import PlaceFilterBar from "../components/common/PlaceFilterBar";
import PlaceRankCard from "../components/board/PlaceRankCard";
import { places } from "../mocks/places";
import type { PlaceFilter } from "../types/place";

export default function BoardPage() {
  const [filter, setFilter] = useState<PlaceFilter>("senior");

  const rankedPlaces = places
    .filter((place) => filter === "senior" || place.category === filter)
    .sort((a, b) =>
      filter === "senior"
        ? b.seniorRecommendationCount - a.seniorRecommendationCount
        : b.recommendationCount - a.recommendationCount,
    );

  return (
    <section className="px-5 pt-6 pb-5 font-noto text-[#453731]">
      <header className="mb-4 flex items-center justify-between">
        <h1 className="font-jua text-xl">게시판</h1>

        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white">
          <Search size={19} strokeWidth={2} aria-hidden="true" />
        </div>
      </header>

      <div className="grid grid-cols-2 rounded-full bg-[#E5E8E4] p-1">
        <span className="flex h-8 items-center justify-center rounded-full bg-white text-[13px] shadow-sm">
          명소 랭킹
        </span>

        <span className="flex h-8 items-center justify-center text-[13px] text-[#948B84]">
          질문 · 꿀팁
        </span>
      </div>

      <div className="mt-4">
        <PlaceFilterBar selected={filter} onChange={setFilter} />
      </div>

      <div className="mt-3 mb-2 flex items-center justify-between">
        <div className="flex items-center gap-1 text-xs font-medium">
          {filter === "senior" ? "선배 픽순" : "추천순"}
          <ChevronRight size={13} aria-hidden="true" />
        </div>

        <span className="text-[10px] text-[#948B84]">
          {filter === "senior" ? "3, 4학년 추천 반영" : "전체 추천 반영"}
        </span>
      </div>

      <div className="flex flex-col gap-2">
        {rankedPlaces.map((place, index) => (
          <PlaceRankCard key={place.id} place={place} rank={index + 1} />
        ))}

        {rankedPlaces.length === 0 && (
          <p className="py-16 text-center text-sm text-[#948B84]">
            아직 등록된 명소가 없어요.
          </p>
        )}
      </div>
    </section>
  );
}
