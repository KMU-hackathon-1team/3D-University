import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Flag, Pencil, X } from "lucide-react";
import { toast } from "sonner";
import { SPOTS } from "../../constants/spots";
import { missions } from "../../mocks/missions";
import { places } from "../../mocks/places";
import { addPost, topPosts } from "../../mocks/posts";
import { placeCategories } from "../../constants/placeCategories";
import { completeMission, doneMissions } from "../../utils/missionProgress";
import { focus } from "../../scene/Player";
import Minimap from "./Minimap";

const NEAR_M = 18; // 이 거리 안에 들어오면 팝업 (Figma G3)
const TAGS = ["친구랑", "혼밥", "데이트"];

type View = "none" | "sheet" | "write" | "missionDone" | "posted";

/** 게임 HUD 위 UI (Figma G2~G6): 미니맵, 장소 근접 팝업, 인기글 시트, 글 남기기, 완료 카드 */
export default function GameOverlay() {
  const [pos, setPos] = useState({ x: focus.x, z: focus.z });
  const [done, setDone] = useState(doneMissions);
  const [dismissed, setDismissed] = useState<string | null>(null); // 닫은 팝업 (그 장소를 떠나면 다시 뜸)
  const [view, setView] = useState<View>("none");
  const [text, setText] = useState("");
  const [tag, setTag] = useState<string | null>(null);

  // 캐릭터 위치를 0.25초마다 읽음
  useEffect(() => {
    const t = setInterval(() => setPos({ x: focus.x, z: focus.z }), 250);
    return () => clearInterval(t);
  }, []);

  // 가장 가까운 장소 (반경 안)
  const nearId = Object.entries(SPOTS)
    .map(([id, s]) => ({ id, d: Math.hypot(s.x - pos.x, s.z - pos.z) }))
    .filter((s) => s.d < NEAR_M)
    .sort((a, b) => a.d - b.d)[0]?.id;
  // 같은 자리에 미션과 게시물 장소가 겹치면 미션 먼저
  const mission = missions.find(
    (m) => !done.includes(m.id) && nearId !== undefined &&
      Math.hypot(SPOTS[m.spot].x - SPOTS[nearId].x, SPOTS[m.spot].z - SPOTS[nearId].z) < 1,
  );
  const place = places.find((p) => p.id === nearId);
  const popular = place ? topPosts(place.id) : [];

  useEffect(() => {
    if (nearId !== dismissed) setDismissed(null); // 떠나면 다시 뜨게
    if (!nearId && (view === "sheet" || view === "write")) setView("none");
  }, [nearId]); // eslint-disable-line react-hooks/exhaustive-deps

  const showPopup = nearId && dismissed !== nearId && view === "none";

  const write = () => {
    if (!place) return toast("게시물이 있는 장소 근처에서 남길 수 있어요");
    setView("write");
  };
  const submit = () => {
    if (!place || !text.trim()) return;
    addPost(place.id, text.trim(), tag ?? undefined);
    setText("");
    setTag(null);
    setView("posted");
  };

  return (
    <>
      <Minimap x={pos.x} z={pos.z} near={nearId} />

      {/* G3-M 미션 도착 */}
      {showPopup && mission && (
        <div className="absolute inset-x-6 top-52 z-30 rounded-[24px] bg-white p-5 shadow-lg">
          <p className="flex items-center gap-1 text-xs font-bold text-[#267C48]">
            <Flag size={14} aria-hidden="true" /> 미션 도착!
          </p>
          <p className="mt-1 font-jua text-xl">{mission.title}</p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setDismissed(nearId)} className="h-11 cursor-pointer rounded-full bg-[#F3F3F1] text-sm font-bold">
              나중에
            </button>
            <button
              type="button"
              onClick={() => {
                setDone(completeMission(mission.id));
                setView("missionDone");
              }}
              className="h-11 cursor-pointer rounded-full bg-[#39D65A] text-sm font-bold text-white"
            >
              미션 완료하기
            </button>
          </div>
        </div>
      )}

      {/* G3-P 장소 근접 → 인기글 말풍선 */}
      {showPopup && !mission && place && (
        <button
          type="button"
          onClick={() => setView("sheet")}
          className="absolute top-52 left-4 z-30 flex max-w-[78%] cursor-pointer flex-col items-start gap-1.5 text-left"
        >
          <span className="rounded-full bg-[#39D65A] px-3 py-1 text-xs font-bold text-white shadow">📍 {place.name}</span>
          {popular.map((p) => (
            <span key={p.id} className="rounded-2xl rounded-tl-sm bg-white px-3 py-2 text-xs shadow">
              {p.emoji} {p.text} <span className="text-[#E5576F]">♥{p.likes}</span>
            </span>
          ))}
          {popular.length === 0 && <span className="rounded-2xl bg-white px-3 py-2 text-xs shadow">아직 글이 없어요. 첫 글을 남겨 보세요!</span>}
        </button>
      )}

      {/* 글 남기기 (G2) */}
      {view === "none" && (
        <button
          type="button"
          onClick={write}
          aria-label="글 남기기"
          className="absolute right-5 bottom-32 z-20 flex h-16 w-16 cursor-pointer flex-col items-center justify-center rounded-full bg-[#39D65A] text-white shadow-md active:scale-95"
        >
          <Pencil size={22} aria-hidden="true" />
          <span className="text-[10px] font-bold">글 남기기</span>
        </button>
      )}

      {/* G4 인기글 바텀시트 */}
      {view === "sheet" && place && (
        <Sheet onClose={() => { setView("none"); setDismissed(nearId ?? null); }}>
          <h2 className="font-jua text-2xl">{place.name}</h2>
          <p className="mt-1 text-xs text-[#948B84]">
            {placeCategories[place.category].label} · {place.description}
          </p>
          <ul className="mt-4 flex flex-col gap-2">
            {popular.map((p) => (
              <li key={p.id} className="flex items-center gap-2 rounded-2xl bg-[#F7F6F4] px-4 py-3 text-sm">
                <span className="min-w-0 flex-1">{p.emoji} {p.text}</span>
                <span className="shrink-0 text-xs text-[#948B84]">♥ {p.likes}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Link to={`/places/${place.id}`} className="flex h-12 items-center justify-center rounded-full bg-[#F3F3F1] text-sm font-bold">
              전체 글 보기
            </Link>
            <button type="button" onClick={() => setView("write")} className="h-12 cursor-pointer rounded-full bg-[#39D65A] text-sm font-bold text-white">
              ✎ 여기에 남기기
            </button>
          </div>
        </Sheet>
      )}

      {/* G5 게임 안에서 글 남기기 */}
      {view === "write" && place && (
        <Sheet onClose={() => setView("none")}>
          <h2 className="font-jua text-xl">📍 {place.name}에 남기기</h2>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={120}
            autoFocus
            aria-label="한 줄 후기나 꿀팁"
            placeholder="한 줄 후기나 꿀팁을 남겨요"
            className="mt-3 h-28 w-full resize-none rounded-2xl bg-[#F7F6F4] p-3 text-base outline-none placeholder:text-sm placeholder:text-[#B2A9A2] focus:ring-1 focus:ring-[#568849]"
          />
          <div className="mt-3 flex gap-2">
            {TAGS.map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={tag === t}
                onClick={() => setTag(tag === t ? null : t)}
                className={`h-9 cursor-pointer rounded-full px-4 text-xs font-medium ${tag === t ? "bg-[#2B2522] text-white" : "bg-white ring-1 ring-[#E4E0DC]"}`}
              >
                {t}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={!text.trim()}
            onClick={submit}
            className="mt-4 h-12 w-full cursor-pointer rounded-full bg-[#39D65A] font-jua text-lg text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            남기기
          </button>
        </Sheet>
      )}

      {/* G6 완료 */}
      {(view === "missionDone" || view === "posted") && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/30 px-8">
          <div className="w-full rounded-[28px] bg-white p-6 text-center shadow-xl" role="dialog" aria-modal="true">
            <p className="font-jua text-2xl">{view === "posted" ? "🎉 글을 남겼어요!" : "🎉 미션 완료!"}</p>
            <p className="mt-2 text-sm text-[#6B625C]">
              {view === "posted"
                ? "장소 상세의 추천 글에서 볼 수 있어요"
                : `오늘의 미션 ${done.length} / ${missions.length} 완료`}
            </p>
            <button
              type="button"
              autoFocus
              onClick={() => { setView("none"); setDismissed(nearId ?? null); }}
              className="mt-5 h-12 w-full cursor-pointer rounded-full bg-[#2B2522] font-jua text-lg text-white"
            >
              탐험 계속하기
            </button>
          </div>
        </div>
      )}
    </>
  );
}

function Sheet({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="absolute inset-x-0 bottom-0 z-40 rounded-t-[28px] bg-white px-5 pt-3 pb-6 shadow-[0_-6px_24px_rgba(0,0,0,0.12)]" role="dialog" aria-modal="true">
      <div className="flex justify-end">
        <button type="button" aria-label="닫기" onClick={onClose} className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#F3F3F1]">
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      {children}
    </div>
  );
}
