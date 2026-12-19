import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Gamepad2, LocateFixed, Plus } from "lucide-react";
import MapHeader from "../components/map/MapHeader";
import CampusMap from "../components/map/CampusMap";
import PlaceFilterBar from "../components/common/PlaceFilterBar";
import { getOnboardingProfile } from "../utils/onboarding";
import { SPOTS } from "../constants/spots";
import { placeCategories } from "../constants/placeCategories";
import type { Place, PlaceCategory, PlaceFilter } from "../types/place";
import { api, type Pin, type Today } from "../api";
import rabbitFace from "../assets/images/rabbit-face.png";
import catFace from "../assets/images/cat-face.png";
import foodPin from "../assets/images/pins/food-pin.png";
import catPin from "../assets/images/pins/cat-pin.png";
import datePin from "../assets/images/pins/date-pin.png";
import palettePin from "../assets/images/pins/palette-pin.png";

const HOME = { x: 70, z: 60 };

const placePins: Record<PlaceCategory, string> = {
  food: foodPin,
  date: datePin,
  cat: catPin,
  freeTime: palettePin,
  solo: foodPin,
  photo: palettePin,
};

export default function MapPage({ places: initial }: { places: Place[] }) {
  const navigate = useNavigate();
  // 들어올 때마다 새로 받아서 관리 페이지·3D에서 새로 생긴 장소와 핀 글도 바로 뜨게
  const [places, setPlaces] = useState(initial);
  const [pins, setPins] = useState<Pin[]>([]);
  const [pinId, setPinId] = useState<string | null>(null);
  const [missions, setMissions] = useState<Today["items"]>([]);
  const [missionId, setMissionId] = useState<string | null>(null);

  useEffect(() => {
    api<Place[]>("places")
      .then((all) => {
        for (const { id, name, x, z } of all)
          if (x != null && z != null) SPOTS[id] = { name, x, z };
        setPlaces(all);
      })
      .catch(() => {});
    api<Pin[]>("pins")
      .then(setPins)
      .catch(() => {});
    api<Today>("missions")
      .then((t) => setMissions(t.items))
      .catch(() => {});
  }, []);

  const [profile] = useState(getOnboardingProfile);
  const [filter, setFilter] = useState<PlaceFilter | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focus, setFocus] = useState(HOME);

  const avatarSrc = profile?.character === "cat" ? catFace : rabbitFace;

  const pinned = places.filter(
    (p) =>
      SPOTS[p.id] &&
      (filter === null || filter === "senior" || p.category === filter),
  );

  const selected = pinned.find((p) => p.id === selectedId);

  // 3D에서 장소 밖에 남긴 핀 글: 카테고리가 있으면 그 필터에서, 없으면 '전체'에서만 보임
  const shownPins = pins.filter(
    (p) => filter === null || (filter !== "senior" && p.category === filter),
  );
  const pin = shownPins.find((p) => p.id === pinId);

  // 오늘의 미션: 카테고리가 없어 '전체'에서만
  const shownMissions = filter === null ? missions : [];
  const mission = shownMissions.find((m) => m.id === missionId);

  const pick = (kind: "place" | "pin" | "mission", id: string) => {
    setSelectedId(kind === "place" ? id : null);
    setPinId(kind === "pin" ? id : null);
    setMissionId(kind === "mission" ? id : null);
  };

  return (
    <section className="relative isolate h-full overflow-hidden bg-[#E7F3F8] font-noto text-[#453731]">
      <CampusMap focus={focus} className="absolute inset-0">
        {(pos) =>
          pinned
            .map((p) => (
              <button
                key={p.id}
                type="button"
                aria-label={`${p.name} 장소 카드 열기`}
                onClick={() => {
                  pick("place", p.id);
                  setFocus({
                    x: SPOTS[p.id].x,
                    z: SPOTS[p.id].z,
                  });
                }}
                className="absolute -translate-x-1/2 -translate-y-full cursor-pointer touch-manipulation focus-visible:outline-2"
                style={pos(SPOTS[p.id].x, SPOTS[p.id].z)}
              >
                <span className="flex flex-col items-center">
                  <img
                    src={placePins[p.category]}
                    alt=""
                    draggable={false}
                    className="h-16 w-16 select-none object-contain"
                  />

                  <span className="-mt-1 max-w-[110px] truncate rounded-full bg-white px-2 py-0.5 text-[10px] font-medium shadow-sm">
                    {p.name}
                  </span>
                </span>
              </button>
            ))
            .concat(
              shownPins.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  aria-label={`핀 글: ${p.text}`}
                  onClick={() => {
                    pick("pin", p.id);
                    setFocus({ x: p.x, z: p.z });
                  }}
                  className="absolute -translate-x-1/2 -translate-y-full cursor-pointer touch-manipulation text-2xl drop-shadow focus-visible:outline-2"
                  style={pos(p.x, p.z)}
                >
                  {p.category ? (
                    <img
                      src={placePins[p.category]}
                      alt=""
                      draggable={false}
                      className="h-12 w-12 select-none object-contain"
                    />
                  ) : (
                    "📌"
                  )}
                </button>
              )),
            )
            .concat(
              shownMissions.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  aria-label={`미션: ${m.title}`}
                  onClick={() => {
                    pick("mission", m.id);
                    setFocus({ x: m.x, z: m.z });
                  }}
                  className="absolute flex -translate-x-1/2 -translate-y-full cursor-pointer touch-manipulation flex-col items-center focus-visible:outline-2"
                  style={pos(m.x, m.z)}
                >
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-full border-[3px] border-white text-lg shadow-md ${
                      m.done ? "bg-[#C9C4BF]" : "bg-[#FFD84D]"
                    }`}
                  >
                    {m.emoji}
                  </span>
                  <span className="mt-0.5 rounded-full bg-[#2B2522] px-2 py-0.5 text-[10px] font-medium text-white">
                    {m.done ? "완료" : "미션"}
                  </span>
                </button>
              )),
            )
        }
      </CampusMap>

      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 pt-4">
        <div className="pointer-events-auto px-4">
          <MapHeader
            nickname={profile?.name ?? "닉네임"}
            avatarSrc={avatarSrc}
          />
        </div>

        <div className="pointer-events-auto mt-2 px-4">
          <PlaceFilterBar
            selected={filter}
            onChange={(next) =>
              setFilter((current) => (current === next ? null : next))
            }
            variant="map"
          />
        </div>
      </div>

      {mission && (
        <div className="absolute inset-x-0 bottom-0 z-20 rounded-t-[28px] bg-white px-5 pt-3 pb-6 shadow-[0_-6px_24px_rgba(0,0,0,0.08)]">
          <button
            type="button"
            aria-label="미션 카드 닫기"
            onClick={() => setMissionId(null)}
            className="mx-auto mb-3 block h-1.5 w-12 cursor-pointer rounded-full bg-[#E4E0DC]"
          />

          {mission.imageUrl && (
            <img
              src={mission.imageUrl}
              alt=""
              className="mb-3 h-32 w-full rounded-2xl object-cover"
            />
          )}

          <p className="text-xs font-bold text-green-700">
            {mission.emoji} 오늘의 미션{mission.done ? " · 완료" : ""}
          </p>

          <h2 className="mt-1 font-jua text-xl">{mission.title}</h2>

          <p className="mt-1 text-sm text-[#675A52]">{mission.description}</p>

          <button
            type="button"
            onClick={() =>
              navigate(
                `/explore?place=${mission.spot}&mission=${mission.id}&x=${mission.x}&z=${mission.z}`,
              )
            }
            className="mt-4 flex h-12 w-full cursor-pointer touch-manipulation items-center justify-center gap-2 rounded-full bg-[#91F4A6] font-jua text-base text-[#245D31] focus-visible:outline-2"
          >
            <Gamepad2 size={20} strokeWidth={1.8} aria-hidden="true" />
            3D로 들어가기
          </button>
        </div>
      )}

      {pin && !selected && (
        <div className="absolute inset-x-0 bottom-0 z-20 rounded-t-[28px] bg-white px-5 pt-3 pb-6 shadow-[0_-6px_24px_rgba(0,0,0,0.08)]">
          <button
            type="button"
            aria-label="핀 글 닫기"
            onClick={() => setPinId(null)}
            className="mx-auto mb-3 block h-1.5 w-12 cursor-pointer rounded-full bg-[#E4E0DC]"
          />

          <p className="text-xs text-[#948B84]">
            📌 {pin.category ? placeCategories[pin.category].label + " · " : ""}
            {pin.author}
          </p>

          <p className="mt-1 text-base">{pin.text}</p>
        </div>
      )}

      {selected ? (
        <div className="absolute inset-x-0 bottom-0 z-20 rounded-t-[28px] bg-white px-5 pt-3 pb-5 shadow-[0_-6px_24px_rgba(0,0,0,0.08)] motion-safe:animate-[map-card-enter_180ms_ease-out_both]">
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
              className="flex h-12 cursor-pointer touch-manipulation items-center justify-center gap-2 rounded-full bg-[#91F4A6] font-jua text-base text-[#245D31] transition duration-150 hover:bg-[#79EE94] motion-safe:active:scale-[0.98] focus-visible:outline-2"
            >
              <Gamepad2 size={20} strokeWidth={1.8} aria-hidden="true" />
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
