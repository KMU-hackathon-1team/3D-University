import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Pencil, X } from "lucide-react";
import { toast } from "sonner";
import { SPOTS } from "../../constants/spots";
import type { Place, PlaceCategory } from "../../types/place";
import { api, put, type Detail, type Pin, type Today } from "../../api";
import MissionPrompt from "./MissionPrompt";
import { placeCategories } from "../../constants/placeCategories";
import { focus, greet } from "../../scene/Player";
import Minimap from "./Minimap";
import { setMarks } from "../../scene/markStore";

const NEAR_M = 18; // 이 거리 안에 들어오면 팝업 (Figma G3)
const TAGS = ["친구랑", "혼밥", "데이트"];

type View = "none" | "sheet" | "write" | "missionDone" | "posted";

/** 게임 HUD 위 UI (Figma G2~G6): 미니맵, 장소 근접 팝업, 인기글 시트, 글 남기기, 완료 카드 */
export default function GameOverlay({ places, capture }: { places: Place[]; capture: () => string }) {
  const [pos, setPos] = useState({ x: focus.x, z: focus.z });
  const [today, setToday] = useState<Today>();
  const [detail, setDetail] = useState<Detail>();
  const [saving, setSaving] = useState(false);
  const [photo, setPhoto] = useState("");
  const [pins, setPins] = useState<Pin[]>([]);
  const target = new URLSearchParams(location.search).get("mission");
  const missions = today?.items ?? [];
  const done = missions.filter(m => m.done);
  useEffect(() => {
    const controller = new AbortController();
    api<Today>("missions", { signal: controller.signal }).then(setToday).catch(() => {
      if (!controller.signal.aborted) toast.error("미션을 불러오지 못했어요.");
    });
    api<Pin[]>("pins", { signal: controller.signal }).then(setPins).catch(() => {});
    return () => controller.abort();
  }, []);
  // 3D 장면(복슬이·글판)에 넘김
  useEffect(() => setMarks({ missions: today?.items ?? [], pins, placeIds: places.map((p) => p.id) }), [today, pins, places]);
  const [dismissed, setDismissed] = useState<string | null>(null); // 닫은 팝업 (그 장소를 떠나면 다시 뜸)
  const [view, setView] = useState<View>("none");
  const [text, setText] = useState("");
  const [tag, setTag] = useState<string | null>(null);
  const [category, setCategory] = useState<PlaceCategory | null>(null); // 핀 글 카테고리 (2D 지도 필터)

  // 캐릭터 위치를 0.25초마다 읽음
  useEffect(() => {
    const t = setInterval(() => setPos({ x: focus.x, z: focus.z }), 250);
    return () => clearInterval(t);
  }, []);

  // 가장 가까운 장소 (반경 안)
  const nearId = Object.entries(SPOTS)
    .map(([id, s]) => ({ id, d: Math.hypot(s.x - pos.x, s.z - pos.z) }))
    .filter((s) => s.d <= NEAR_M)
    .sort((a, b) => a.d - b.d)[0]?.id;
  // 미션은 자기 좌표로만 판정 (관리 페이지에서 지도에 찍은 미션은 게시물 장소와 안 겹침). 겹치면 미션 먼저
  const dist = (m: { x: number; z: number }) => Math.hypot(m.x - pos.x, m.z - pos.z);
  const available = missions.filter(m => !m.done && dist(m) <= (today?.radiusMeters ?? NEAR_M))
    .sort((a, b) => dist(a) - dist(b));
  const mission = available.find(m => m.id === target) ?? available[0];
  const nearKey = mission?.id ?? nearId; // 팝업을 닫은 자리 기억용
  const place = places.find((p) => p.id === nearId);
  const placeId = place?.id;
  const nearPins = pins.filter((p) => Math.hypot(p.x - pos.x, p.z - pos.z) <= NEAR_M).slice(-3);
  const popular = detail?.place.id === placeId ? detail?.posts.slice(0, 3) ?? [] : [];
  useEffect(() => {
    if (!placeId) return;
    const controller = new AbortController();
    api<Detail>(`places/${placeId}`, { signal: controller.signal }).then(setDetail).catch(() => {
      if (!controller.signal.aborted) toast.error("장소 정보를 불러오지 못했어요.");
    });
    return () => controller.abort();
  }, [placeId]);

  async function complete() {
    if (!mission || saving || !today) return;
    setSaving(true);
    try {
      const image = mission.action === "PHOTO" ? capture() : "";
      if (mission.action === "GREET") greet();
      await put(`missions/${mission.id}/complete`, { x: focus.x, z: focus.z, action: mission.action });
      setPhoto(image);
      setToday({ ...today, items: missions.map(m => m.id === mission.id ? { ...m, done: true } : m) });
      setView("missionDone");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "미션 처리에 실패했어요.");
    } finally {
      setSaving(false);
    }
  }
  useEffect(() => {
    if (nearKey !== dismissed) setDismissed(null); // 떠나면 다시 뜨게
    if (!nearId && (view === "sheet" || view === "write")) setView("none");
  }, [nearKey, nearId]); // eslint-disable-line react-hooks/exhaustive-deps

  const showPopup = nearKey && dismissed !== nearKey && view === "none";

  // 장소 근처면 그 장소 글, 아니면 지금 자리에 핀 글
  const write = () => setView("write");
  const submit = async () => {
    if (!text.trim() || saving) return;
    setSaving(true);
    try {
      const body = JSON.stringify({ text: text.trim(), tag, x: focus.x, z: focus.z, category: place ? null : category });
      const headers = { "Content-Type": "application/json" };
      if (place) {
        await api(`places/${place.id}/posts`, { method: "POST", headers, body });
        api<Detail>(`places/${place.id}`).then(setDetail).catch(() => {});
        setMarks({ rev: Date.now() });
      } else {
        const pin = await api<Pin>("pins", { method: "POST", headers, body });
        setPins((all) => [...all, pin]);
      }
      setText("");
      setTag(null);
      setCategory(null);
      setView("posted");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "글을 등록하지 못했어요.");
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    if ((showPopup || view !== "none") && document.pointerLockElement) document.exitPointerLock();
  }, [showPopup, view]);

  return (
    <>
      <Minimap x={pos.x} z={pos.z} near={nearId} pins={pins} />
      {showPopup && mission && (
        <MissionPrompt mission={mission} saving={saving} dismiss={() => setDismissed(nearKey!)} complete={complete} />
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

      {/* 장소 밖 핀 글: 근처에 가면 말풍선 */}
      {view === "none" && !place && !(showPopup && mission) && nearPins.length > 0 && (
        <div className="pointer-events-none absolute top-52 left-4 z-30 flex max-w-[78%] flex-col items-start gap-1.5">
          <span className="rounded-full bg-[#F5A524] px-3 py-1 text-xs font-bold text-white shadow">📌 여기 남긴 글</span>
          {nearPins.map((p) => (
            <span key={p.id} className="rounded-2xl rounded-tl-sm bg-white px-3 py-2 text-xs shadow">
              {p.text} <span className="text-[#948B84]">· {p.author}</span>
            </span>
          ))}
        </div>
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
        <Sheet onClose={() => { setView("none"); setDismissed(nearKey ?? null); }}>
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
      {view === "write" && (
        <Sheet onClose={() => setView("none")}>
          <h2 className="font-jua text-xl">{place ? `📍 ${place.name}에 남기기` : "📌 여기에 남기기"}</h2>
          {!place && <p className="mt-1 text-xs text-[#948B84]">지금 서 있는 자리에 핀으로 남아요</p>}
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
          {!place && (
            <div className="mt-2 flex flex-wrap gap-2" aria-label="카테고리 (지도에서 이 카테고리로 보여요)">
              {Object.entries(placeCategories).filter(([k]) => k !== "senior").map(([k, c]) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={category === k}
                  onClick={() => setCategory(category === k ? null : (k as PlaceCategory))}
                  className={`h-8 cursor-pointer rounded-full px-3 text-xs ${category === k ? "bg-[#39D65A] text-white" : "bg-white ring-1 ring-[#E4E0DC]"}`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            disabled={saving || !text.trim()}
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
                ? place ? "장소 상세의 추천 글에서 볼 수 있어요" : "지도와 3D에서 이 자리에 핀으로 보여요"
                : `오늘의 미션 ${done.length} / ${missions.length} 완료`}
            </p>
            {view === "missionDone" && photo && (
              <a className="my-3 block text-sm font-bold text-green-700" href={photo} download="campus.jpg">기념사진 저장</a>
            )}
            <button
              type="button"
              autoFocus
              onClick={() => { setView("none"); setDismissed(nearKey ?? null); }}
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
