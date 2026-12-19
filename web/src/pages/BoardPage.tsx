import { useState } from "react";
import { ChevronRight, Search, X } from "lucide-react";
import BoardTabs from "../components/board/BoardTabs";
import type { BoardTab } from "../components/board/BoardTabs";
import PlaceFilterBar from "../components/common/PlaceFilterBar";
import PlaceRankCard from "../components/board/PlaceRankCard";
import QuestionBoard from "../components/board/QuestionBoard";
import type { Place } from "../types/place";
import type { PlaceFilter } from "../types/place";

export default function BoardPage({ places }: { places: Place[] }) {
  const [tab, setTab] = useState<BoardTab>("ranking");
  const [filter, setFilter] = useState<PlaceFilter | null>(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [query, setQuery] = useState("");

  const keyword = query.trim().toLowerCase();
  const isSearching = keyword.length > 0;

  const rankedPlaces = places
    .filter((place) =>
      isSearching
        ? place.name.toLowerCase().includes(keyword)
        : filter === null || filter === "senior" || place.category === filter,
    )
    .sort((a, b) =>
      !isSearching && filter === "senior"
        ? b.seniorRecommendationCount - a.seniorRecommendationCount
        : b.recommendationCount - a.recommendationCount,
    );

  const closeSearch = () => {
    setIsSearchOpen(false);
    setQuery("");
  };

  const handleTabChange = (nextTab: BoardTab) => {
    if (tab === nextTab) return;

    setTab(nextTab);
    closeSearch();
  };

  return (
    <section className="flex min-h-full flex-col px-5 pt-6 pb-5 font-noto text-[#453731]">
      <header className="mb-4 flex h-10 shrink-0 items-center justify-between">
        <h1 className="font-jua text-xl">게시판</h1>

        <button
          type="button"
          aria-label={isSearchOpen ? "검색 닫기" : "장소 검색"}
          aria-expanded={tab === "ranking" ? isSearchOpen : undefined}
          disabled={tab !== "ranking"}
          onClick={() => (isSearchOpen ? closeSearch() : setIsSearchOpen(true))}
          className="flex h-10 w-10 cursor-pointer touch-manipulation items-center justify-center rounded-full bg-white transition duration-150 enabled:hover:bg-[#E8E8E8] motion-safe:enabled:active:scale-95 disabled:cursor-default focus-visible:outline-2"
        >
          {isSearchOpen ? <X size={19} /> : <Search size={19} />}
        </button>
      </header>

      {tab === "ranking" && isSearchOpen && (
        <div className="mb-4 flex h-11 shrink-0 items-center gap-2 rounded-full bg-white px-4 focus-within:ring-1 focus-within:ring-[#568849]">
          <Search
            size={18}
            className="shrink-0 text-[#948B84]"
            aria-hidden="true"
          />

          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="장소 이름을 검색해 보세요"
            aria-label="장소 이름 검색"
            autoComplete="off"
            autoFocus
            className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-sm placeholder:text-[#948B84]"
          />
        </div>
      )}

      <BoardTabs selected={tab} onChange={handleTabChange} />

      {tab === "ranking" ? (
        <>
          {!isSearching && (
            <div className="mt-4">
              <PlaceFilterBar
                selected={filter}
                onChange={(next) =>
                  setFilter((current) => (current === next ? null : next))
                }
              />
            </div>
          )}

          <div className="mt-3 mb-2 flex items-center justify-between">
            <div className="flex items-center gap-1 text-xs font-medium">
              {isSearching
                ? "검색 결과"
                : filter === "senior"
                  ? "선배 픽순"
                  : "추천순"}

              {!isSearching && <ChevronRight size={13} aria-hidden="true" />}
            </div>

            <span className="text-[10px] text-[#948B84]">
              {isSearching
                ? `${rankedPlaces.length}개 장소`
                : filter === "senior"
                  ? "3, 4학년 추천 반영"
                  : "전체 추천 반영"}
            </span>
          </div>

          <div className="flex flex-col gap-2">
            {rankedPlaces.map((place, index) => (
              <PlaceRankCard key={place.id} place={place} rank={index + 1} />
            ))}

            {rankedPlaces.length === 0 && (
              <p className="py-16 text-center text-sm text-[#948B84]">
                {isSearching
                  ? "검색 결과가 없어요."
                  : "아직 등록된 명소가 없어요."}
              </p>
            )}
          </div>
        </>
      ) : (
        <QuestionBoard />
      )}
    </section>
  );
}
