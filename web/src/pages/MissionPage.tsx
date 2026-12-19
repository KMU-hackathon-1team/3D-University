import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Gamepad2, MapPin } from "lucide-react";
import { api, type Today } from "../api";
import { SPOTS } from "../constants/spots";

const filters = [
  { key: "all", label: "전체" },
  { key: "todo", label: "진행 전" },
  { key: "done", label: "완료" },
] as const;
type Filter = (typeof filters)[number]["key"];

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
        .then((value) => { setData(value); setFailed(false); })
        .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    };
    refresh();
    window.addEventListener("focus", refresh);
    return () => {
      controller.abort();
      window.removeEventListener("focus", refresh);
    };
  }, []);
  if (failed) return <button className="m-6" onClick={() => location.reload()}>미션 불러오기 실패 · 다시 시도</button>;
  if (!data) return <p className="p-6" role="status">오늘의 미션을 불러오고 있어요.</p>;
  const missions = data.items;
  const selected = missions.find((m) => m.id === chosen && !m.done)?.id ?? data.recommendedId;
  const mission = missions.find((m) => m.id === selected);
  const doneCount = data.doneCount;
  const shown = missions.filter((m) =>
    filter === "all" ? true : filter === "done" ? m.done : !m.done,
  );

  return (
    <section className="flex min-h-full flex-col px-5 pt-6 font-noto text-[#453731]">
      <header className="flex h-10 items-center">
        <h1 className="font-jua text-2xl">미션</h1>
      </header>
      <p className="mt-1 text-xs text-[#948B84]">
        건물 앞에 가면 미션이 떠요. 하나씩 깨 보세요
      </p>

      <div className="mt-4 rounded-[20px] bg-[#ECFDF1] px-4 py-3 ring-1 ring-[#9BF0B0]">
        <p className="text-sm font-bold text-[#267C48]">
          오늘의 미션 {doneCount} / {data.totalCount} 완료
        </p>
        <div
          className="mt-2 h-2 overflow-hidden rounded-full bg-white"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={data.totalCount}
          aria-valuenow={doneCount}
          aria-label="오늘의 미션 진행도"
        >
          <div
            className="h-full rounded-full bg-[#39D65A]"
            style={{ width: `${(doneCount / data.totalCount) * 100}%` }}
          />
        </div>
      </div>

      <div className="mt-4 flex gap-2">
        {filters.map((f) => (
          <button
            key={f.key}
            type="button"
            aria-pressed={filter === f.key}
            onClick={() => setFilter(f.key)}
            className={`h-8 cursor-pointer touch-manipulation rounded-full px-4 text-xs font-medium focus-visible:outline-2 ${
              filter === f.key
                ? "bg-[#2B2522] text-white"
                : "bg-white text-[#453731] ring-1 ring-[#E4E0DC]"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <ul className="mt-3 flex flex-col gap-2">
        {shown.map((m) => {
          const isSelected = m.id === selected;
          return (
            <li key={m.id}>
              <button
                type="button"
                aria-pressed={isSelected}
                disabled={m.done}
                onClick={() => setSelected(m.id)}
                className={`flex w-full cursor-pointer touch-manipulation items-center gap-3 rounded-[20px] bg-white px-3 py-3 text-left transition-transform active:scale-[0.98] motion-reduce:transform-none focus-visible:outline-2 disabled:cursor-default disabled:bg-[#F7F6F4] ${
                  isSelected ? "ring-2 ring-[#39D65A]" : ""
                }`}
              >
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-xl ${
                    m.done ? "bg-[#ECEAE7] grayscale" : "bg-[#ECFDF1]"
                  }`}
                  aria-hidden="true"
                >
                  {m.emoji}
                </div>

                <div className="min-w-0 flex-1">
                  <h2
                    className={`text-[14px] font-bold leading-snug ${m.done ? "text-[#A39A93]" : ""}`}
                  >
                    {m.title}
                  </h2>
                  <p className="mt-1 flex items-center gap-0.5 text-[11px] text-[#948B84]">
                    <MapPin size={11} aria-hidden="true" />
                    {SPOTS[m.spot]?.name}
                    {m.done && " · 완료"}
                  </p>
                </div>

                {m.done && (
                  <span className="flex shrink-0 items-center gap-0.5 rounded-full bg-[#ECEAE7] px-2.5 py-1 text-[11px] font-bold text-[#8E827A]">
                    완료 <Check size={11} aria-hidden="true" />
                  </span>
                )}
              </button>
            </li>
          );
        })}

        {shown.length === 0 && (
          <li className="py-12 text-center text-sm text-[#948B84]">
            {filter === "done" ? "아직 깬 미션이 없어요." : "남은 미션이 없어요!"}
          </li>
        )}
      </ul>

      <div className="sticky bottom-0 mt-auto bg-[#F3F3F1] pt-4 pb-4">
        <button
          type="button"
          onClick={() =>
            navigate(mission ? `/explore?place=${mission.spot}&mission=${mission.id}` : "/explore")
          }
          className="flex h-13 w-full cursor-pointer touch-manipulation items-center justify-center gap-2 rounded-full bg-[#39D65A] font-jua text-lg text-white transition-transform active:scale-[0.98] motion-reduce:transform-none focus-visible:outline-2"
        >
          <Gamepad2 size={22} aria-hidden="true" />
          3D로 들어가기
        </button>
        <p className="mt-2 text-center text-[11px] text-[#948B84]">
          {mission
            ? `${SPOTS[mission.spot]?.name} 앞에서 캐릭터가 시작해요`
            : "본부관 앞에서 캐릭터가 시작해요"}
        </p>
      </div>
    </section>
  );
}

