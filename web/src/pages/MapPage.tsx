import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Gamepad2, LocateFixed, Plus } from "lucide-react";
import MapHeader from "../components/map/MapHeader";
import CampusMap from "../components/map/CampusMap";
import PlaceFilterBar from "../components/common/PlaceFilterBar";
import { getOnboardingProfile } from "../utils/onboarding";
import type { Place } from "../types/place";
import { api, type Pin } from "../api";
import { SPOTS } from "../constants/spots";
import { placeCategories } from "../constants/placeCategories";
import type { PlaceFilter } from "../types/place";
import rabbitFace from "../assets/images/rabbit-face.png";
import catFace from "../assets/images/cat-face.png";

const HOME = { x: 70, z: 60 }; // 처음 보이는 곳: 본부관~미래관 사이

export default function MapPage({ places }: { places: Place[] }) {
  const navigate = useNavigate();
  const [profile] = useState(getOnboardingProfile);
  const [filter, setFilter] = useState<PlaceFilter | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focus, setFocus] = useState(HOME);
  const [pins, setPins] = useState<Pin[]>([]);
  const [openPin, setOpenPin] = useState<string | null>(null);
  useEffect(() => {
    api<Pin[]>("pins").then(setPins).catch(() => {});
  }, []);

  const avatarSrc = profile?.character === "cat" ? catFace : rabbitFace;
  // 지도에 찍을 장소 = 3D 위치(spots)가 있는 게시판 장소
  const pinned = places.filter(
    (p) =>
      SPOTS[p.id] &&
      (filter === null || filter === "senior" || p.category === filter),
  );
  const selected = pinned.find((p) => p.id === selectedId);

  return (
    <section className="relative isolate h-full overflow-hidden bg-[#E7F3F8] font-noto text-[#453731]">
      <CampusMap focus={focus} className="absolute inset-0">
        {(pos) => [
          // 3D에서 장소 밖에 남긴 글 (그 자리 핀)
          ...pins.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-label={`남긴 글: ${p.text}`}
              aria-expanded={openPin === p.id}
              onClick={() => setOpenPin(openPin === p.id ? null : p.id)}
              className="absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer touch-manipulation"
              style={pos(p.x, p.z)}
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-[#F5A524] text-xs shadow">📌</span>
              {openPin === p.id && (
                <span className="absolute bottom-full left-1/2 mb-1 w-max max-w-[180px] -translate-x-1/2 rounded-2xl bg-white px-3 py-2 text-left text-xs shadow-md">
                  {p.text}
                </span>
              )}
            </button>
          )),
          ...pinned.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-label={`${p.name} 장소 카드 열기`}
              onClick={() => {
                setSelectedId(p.id);
                setFocus({ x: SPOTS[p.id].x, z: SPOTS[p.id].z });
              }}
              className="absolute -translate-x-1/2 -translate-y-full cursor-pointer touch-manipulation"
              style={pos(SPOTS[p.id].x, SPOTS[p.id].z)}
            >
              {/* 카테고리 아이콘 핀 + 이름 */}
              <span className="flex flex-col items-center">
                <span className="flex h-10 w-10 items-center justify-center rounded-full border-[3px] border-white bg-[#39D65A] text-white shadow-md">
                  {(() => {
                    const { Icon } = placeCategories[p.category];
                    return <Icon size={18} strokeWidth={2.2} aria-hidden="true" />;
                  })()}
                </span>
                <span className="-mt-0.5 h-2 w-2 rotate-45 bg-[#39D65A]" />
                <span className="mt-0.5 max-w-[110px] truncate rounded-full bg-white px-2 py-0.5 text-[10px] font-medium shadow-sm">
                  {p.name}
                </span>
              </span>
            </button>
          )),
        ]}
      </CampusMap>

      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 pt-4">
        <div className="pointer-events-auto px-4">
          <MapHeader nickname={profile?.name ?? "닉네임"} avatarSrc={avatarSrc} />
        </div>
        <div className="pointer-events-auto mt-2 px-4">
          <PlaceFilterBar
            selected={filter}
            onChange={(next) => setFilter(filter === next ? null : next)}
            variant="map"
          />
        </div>
      </div>

      {selected ? (
        <div className="absolute inset-x-0 bottom-0 z-20 rounded-t-[28px] bg-white px-5 pt-3 pb-5 shadow-[0_-6px_24px_rgba(0,0,0,0.08)]">
          <button
            type="button"
            aria-label="장소 카드 닫기"
            onClick={() => setSelectedId(null)}
            className="mx-auto mb-3 block h-1.5 w-12 cursor-pointer rounded-full bg-[#E4E0DC]"
          />
          <h2 className="font-jua text-xl">{selected.name}</h2>
          <p className="mt-1 text-xs text-[#948B84]">
            {placeCategories[selected.category].label} · {selected.description}
          </p>
          <div className="mt-4 grid grid-cols-[1fr_1.4fr] gap-2">
            <Link
              to={`/places/${selected.id}`}
              className="flex h-12 items-center justify-center rounded-full bg-[#F3F3F1] text-sm font-bold focus-visible:outline-2"
            >
              게시글 보기
            </Link>
            <button
              type="button"
              onClick={() => navigate(`/explore?place=${selected.id}`)}
              className="flex h-12 cursor-pointer touch-manipulation items-center justify-center gap-1.5 rounded-full bg-[#39D65A] text-sm font-bold text-white focus-visible:outline-2"
            >
              <Gamepad2 size={18} aria-hidden="true" />
              3D로 들어가기
            </button>
          </div>
          <p className="mt-2 text-[11px] text-[#948B84]">
            이 장소 앞에서 캐릭터가 시작해요
          </p>
        </div>
      ) : (
        <>
          <button
            type="button"
            aria-label="캠퍼스 가운데로"
            onClick={() => setFocus({ ...HOME })}
            className="absolute right-5 bottom-20 z-10 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-white shadow-sm focus-visible:outline-2"
          >
            <LocateFixed size={20} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => navigate("/places/report")}
            className="absolute right-5 bottom-5 z-10 flex h-11 cursor-pointer touch-manipulation items-center gap-1.5 rounded-full bg-[#91F4A6] px-5 font-jua text-base text-[#245D31] transition duration-150 hover:bg-[#79EE94] hover:shadow-md motion-safe:hover:-translate-y-0.5 motion-safe:active:translate-y-0 motion-safe:active:scale-95 focus-visible:outline-2"
          >
            <Plus size={20} strokeWidth={2} aria-hidden="true" />
            명소 제보
          </button>
        </>
      )}
    </section>
  );
}
