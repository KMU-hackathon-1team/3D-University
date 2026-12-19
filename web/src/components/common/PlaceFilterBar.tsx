import { placeCategories } from "../../constants/placeCategories";
import type { PlaceFilter } from "../../types/place";

type Props = {
  selected: PlaceFilter | null;
  onChange: (filter: PlaceFilter) => void;
  variant?: "board" | "map" | "report";
  showSenior?: boolean;
};

const filters: PlaceFilter[] = [
  "senior",
  "food",
  "date",
  "cat",
  "freeTime",
  "solo",
  "photo",
];

export default function PlaceFilterBar({
  selected,
  onChange,
  variant = "board",
  showSenior = true,
}: Props) {
  const visibleFilters = showSenior
    ? filters
    : filters.filter((filter) => filter !== "senior");

  const activeStyle =
    variant === "map"
      ? "bg-[#91F4A6] text-[#245D31]"
      : "bg-[#101010] text-white";

  const inactiveStyle =
    variant === "report"
      ? "bg-white text-[#675A52] ring-1 ring-inset ring-[#E8E1D8]"
      : "bg-white text-[#675A52]";

  return (
    <div
      role="group"
      aria-label="장소 카테고리"
      className="flex gap-2 overflow-x-auto overscroll-x-contain py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {visibleFilters.map((filter) => {
        const { label, Icon } = placeCategories[filter];
        const isActive = selected === filter;

        return (
          <button
            key={filter}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange(filter)}
            className={`flex h-9 shrink-0 cursor-pointer select-none items-center gap-1.5 whitespace-nowrap rounded-full px-3 font-noto text-xs transition-colors active:scale-95 motion-reduce:transform-none focus-visible:outline-2 focus-visible:-outline-offset-2 ${
              isActive ? activeStyle : inactiveStyle
            }`}
          >
            <Icon size={16} strokeWidth={1.8} aria-hidden="true" />
            {label}
          </button>
        );
      })}
    </div>
  );
}
