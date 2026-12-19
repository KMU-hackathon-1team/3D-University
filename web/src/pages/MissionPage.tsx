import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BookOpen,
  Cat,
  Check,
  Gamepad2,
  Hand,
  Landmark,
  Leaf,
  MapPin,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { api, type Today } from "../api";
import { SPOTS } from "../constants/spots";

const filters = [
  { key: "all", label: "전체" },
  { key: "todo", label: "진행 전" },
  { key: "done", label: "완료" },
] as const;

type Filter = (typeof filters)[number]["key"];

const missionIcons: Partial<Record<string, LucideIcon>> = {
  mirae: Landmark,
  bugak: Leaf,
  library: BookOpen,
  gate: Hand,
  gonghak: Cat,
};

export default function MissionPage() {
  const navigate = useNavigate();

  const [filter, setFilter] = useState<Filter>("all");
  const [data, setData] = useState<Today>();
  const [failed, setFailed] = useState(false);
  const [chosen, setSelected] = useState<string>();

  useEffect(() => {
    const controller = new AbortController();

    const refresh = () => {
      api<Today>("missions", { signal: controller.signal })
        .then((value) => {
          setData(value);
          setFailed(false);
        })
        .catch(() => {
          if (!controller.signal.aborted) setFailed(true);
        });
    };

    refresh();
    window.addEventListener("focus", refresh);

    return () => {
      controller.abort();
      window.removeEventListener("focus", refresh);
    };
  }, []);

  if (failed) {
    return (
      <button className="m-6" onClick={() => location.reload()}>
        미션 불러오기 실패 · 다시 시도
      </button>
    );
  }

  if (!data) {
    return (
      <p className="p-6" role="status">
        오늘의 미션을 불러오고 있어요.
      </p>
    );
  }

  const missions = data.items;

  const selected =
    missions.find((m) => m.id === chosen && !m.done)?.id ?? data.recommendedId;

  const mission = missions.find((m) => m.id === selected);
  const doneCount = data.doneCount;

  const progress =
    data.totalCount > 0 ? (doneCount / data.totalCount) * 100 : 0;

  const shown = missions.filter((m) =>
    filter === "all" ? true : filter === "done" ? m.done : !m.done,
  );

  return (
    <section className="flex min-h-full flex-col px-5 pt-6 font-noto text-[#453731]">
      <header className="flex h-10 shrink-0 items-center">
        <h1 className="font-jua text-xl">미션</h1>
      </header>

      <p className="mt-1 text-xs leading-relaxed text-[#948B84]">
        미션 장소에 도착하면 미션을 수행할 수 있어요.
      </p>

      <div className="mt-4 rounded-[20px] bg-white px-4 py-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold">오늘의 미션</h2>

          <p className="text-sm font-bold tabular-nums text-[#267C48]">
            {doneCount}
            <span className="font-medium text-[#948B84]">
              {" / "}
              {data.totalCount} 완료
            </span>
          </p>
        </div>

        <div
          className="mt-3 h-2 overflow-hidden rounded-full bg-[#E9E9E7]"
          role="progressbar"
          aria-label="오늘의 미션 진행도"
          aria-valuemin={0}
          aria-valuemax={Math.max(data.totalCount, 1)}
          aria-valuenow={doneCount}
        >
          <div
            className="h-full rounded-full bg-[#50E879] transition-[width] duration-300 motion-reduce:transition-none"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {filters.map((f) => (
          <button
            key={f.key}
            type="button"
            aria-pressed={filter === f.key}
            onClick={() => setFilter(f.key)}
            className={`h-9 cursor-pointer touch-manipulation rounded-full px-4 text-xs font-medium transition-colors motion-safe:active:scale-95 focus-visible:outline-2 ${
              filter === f.key
                ? "bg-[#101010] text-white"
                : "bg-white text-[#675A52] ring-1 ring-inset ring-[#E8E1D8]"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <ul className="mt-3 flex flex-col gap-2">
        {shown.map((m) => {
          const isSelected = m.id === selected;
          const Icon = missionIcons[m.spot] ?? MapPin;

          return (
            <li key={m.id}>
              <button
                type="button"
                aria-pressed={isSelected}
                disabled={m.done}
                onClick={() => setSelected(m.id)}
                className={`flex min-h-[76px] w-full cursor-pointer touch-manipulation items-center gap-3 rounded-[20px] bg-white px-3.5 py-3 text-left transition duration-150 enabled:hover:shadow-sm motion-safe:enabled:active:scale-[0.98] focus-visible:outline-2 disabled:cursor-default ${
                  isSelected ? "ring-[1.5px] ring-inset ring-[#568849]" : ""
                }`}
              >
                {m.imageUrl ? (
                  <img src={m.imageUrl} alt="" className={`h-11 w-11 shrink-0 rounded-2xl object-cover ${m.done ? "opacity-50" : ""}`} />
                ) : (
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                    m.done
                      ? "bg-[#F3F3F1] text-[#A39A93]"
                      : "bg-[#ECFDF1] text-[#453731]"
                  }`}
                >
                  <Icon size={23} strokeWidth={1.8} aria-hidden="true" />
                </div>
                )}

                <div className="min-w-0 flex-1">
                  <h2
                    className={`text-sm font-bold leading-snug ${
                      m.done ? "text-[#A39A93]" : ""
                    }`}
                  >
                    {m.title}
                  </h2>

                  <p className="mt-1 flex items-center gap-1 text-[11px] text-[#948B84]">
                    <MapPin size={12} strokeWidth={1.8} aria-hidden="true" />
                    {m.name ?? SPOTS[m.spot]?.name}
                  </p>
                </div>

                {m.done && (
                  <span className="flex shrink-0 items-center gap-1 rounded-full bg-[#ECFDF1] px-2.5 py-1 text-[11px] font-medium text-[#347447]">
                    <Check size={12} strokeWidth={2} aria-hidden="true" />
                    완료
                  </span>
                )}
              </button>
            </li>
          );
        })}

        {shown.length === 0 && (
          <li className="py-12 text-center text-sm text-[#948B84]">
            {filter === "done"
              ? "아직 완료한 미션이 없어요."
              : "남은 미션이 없어요!"}
          </li>
        )}
      </ul>

      <div className="sticky bottom-0 mt-auto bg-[#F3F3F1] pt-5 pb-4">
        <button
          type="button"
          onClick={() =>
            navigate(
              mission
                ? `/explore?place=${mission.spot}&mission=${mission.id}&x=${mission.x}&z=${mission.z}`
                : "/explore",
            )
          }
          className="flex h-12 w-full cursor-pointer touch-manipulation items-center justify-center gap-2 rounded-full bg-[#91F4A6] font-jua text-base text-[#245D31] transition duration-150 hover:bg-[#79EE94] motion-safe:active:scale-[0.98] focus-visible:outline-2"
        >
          <Gamepad2 size={20} strokeWidth={1.8} aria-hidden="true" />
          3D로 들어가기
        </button>

        <p className="mt-2.5 text-center text-[11px] text-[#948B84]">
          {mission
            ? `${mission.name ?? SPOTS[mission.spot]?.name ?? "미션 장소"} 앞에서 캐릭터가 시작해요`
            : "본부관 앞에서 캐릭터가 시작해요"}
        </p>
      </div>
    </section>
  );
}
