import { useEffect, useState } from "react";
import type { ChangeEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Camera, Check, MapPin, X, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import PlaceFilterBar from "../components/common/PlaceFilterBar";
import CampusMap from "../components/map/CampusMap";
import { SPOTS } from "../constants/spots";
import { api } from "../api";
import type { PlaceCategory } from "../types/place";

type AttachedPhoto = {
  file: File;
  url: string;
};

// 서버(ReportPhoto)가 받는 형식·크기
const MAX_PHOTO_SIZE = 5 * 1024 * 1024;
const ACCEPTED_PHOTO_TYPES = ["image/jpeg", "image/png", "image/gif"];
const SNAP_M = 30; // 핀이 이 거리 안이면 그 장소에 대한 제보로 맞춤
const START = { x: 70, z: 60 };

/** 지도 가운데에서 가장 가까운 등록 장소 (30m 안일 때만) */
function snapTo(x: number, z: number) {
  const [best] = Object.entries(SPOTS)
    .map(([id, s]) => ({ id, ...s, d: Math.hypot(s.x - x, s.z - z) }))
    .sort((a, b) => a.d - b.d);
  return best && best.d < SNAP_M ? best : null;
}

export default function PlaceReportPage() {
  const navigate = useNavigate();

  const [category, setCategory] = useState<PlaceCategory | null>(null);
  const [placeName, setPlaceName] = useState("");
  const [description, setDescription] = useState("");
  const [photo, setPhoto] = useState<AttachedPhoto | null>(null);
  const [photoError, setPhotoError] = useState("");
  const [focus] = useState(START);
  const [center, setCenter] = useState(START);
  const [saving, setSaving] = useState(false);

  const snapped = snapTo(center.x, center.z);

  const isFormValid =
    category !== null &&
    placeName.trim().length > 0 &&
    description.trim().length > 0;

  const handlePhotoChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];

    e.target.value = "";

    if (!file) return;

    if (!ACCEPTED_PHOTO_TYPES.includes(file.type)) {
      setPhotoError("JPG, PNG, GIF 이미지만 첨부할 수 있어요.");
      return;
    }

    if (file.size > MAX_PHOTO_SIZE) {
      setPhotoError("사진은 5MB 이하로 첨부해 주세요.");
      return;
    }

    setPhotoError("");
    setPhoto({
      file,
      url: URL.createObjectURL(file),
    });
  };

  const submit = async () => {
    if (!isFormValid || saving || category === null) return;
    const at = snapped ?? center;
    const body = new FormData();
    if (snapped) body.set("placeId", snapped.id);
    body.set("x", String(at.x));
    body.set("z", String(at.z));
    body.set("category", category);
    body.set("name", placeName.trim());
    body.set("memo", description.trim());
    if (photo) body.set("photo", photo.file);
    setSaving(true);
    try {
      await api("place-reports", { method: "POST", body });
      toast.success("제보했어요! 확인되면 지도에 핀이 생겨요");
      navigate("/", { replace: true });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "제보에 실패했어요.",
      );
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    return () => {
      if (photo) URL.revokeObjectURL(photo.url);
    };
  }, [photo]);

  return (
    <main className="mx-auto h-dvh w-full max-w-[480px] overflow-y-auto bg-white font-noto text-[#453731]">
      <div className="flex min-h-full flex-col px-5 pt-5 pb-[max(24px,env(safe-area-inset-bottom))]">
        <header className="flex h-10 shrink-0 items-center gap-3">
          <button
            type="button"
            aria-label="닫기"
            onClick={() => navigate("/", { replace: true })}
            className="-ml-2 flex h-10 w-10 cursor-pointer touch-manipulation items-center justify-center rounded-full transition duration-150 hover:bg-[#F3F3F1] motion-safe:hover:scale-105 motion-safe:active:scale-90 focus-visible:outline-2"
          >
            <X size={23} strokeWidth={1.8} aria-hidden="true" />
          </button>

          <h1 className="font-jua text-xl">숨은 명소 제보</h1>
        </header>

        <section
          aria-label="장소 위치 선택"
          className="relative mt-8 flex h-[180px] shrink-0 items-center justify-center overflow-hidden rounded-[22px] bg-[#E7F3F8]"
        >
          <CampusMap
            focus={focus}
            onScroll={setCenter}
            className="absolute inset-0"
          />
          {/* 지도는 움직이고 핀은 가운데 고정 */}
          <MapPin
            size={36}
            className="pointer-events-none relative -translate-y-1/2 text-[#39D65A]"
            aria-hidden="true"
          />

          <span
            aria-live="polite"
            className="pointer-events-none absolute bottom-3 rounded-full bg-white/90 px-4 py-2 text-[11px] text-[#675A52]"
          >
            {snapped
              ? `${snapped.name} 근처로 맞춰졌어요`
              : "지도를 움직여 핀 위치를 맞춰 주세요"}
          </span>
        </section>

        <fieldset className="mt-4 min-w-0">
          <legend className="font-jua text-base">카테고리</legend>

          <div className="mt-2">
            <PlaceFilterBar
              selected={category}
              onChange={(next) => {
                if (next !== "senior") {
                  setCategory((current) => (current === next ? null : next));
                }
              }}
              variant="report"
              showSenior={false}
            />
          </div>
        </fieldset>

        <div className="mt-4">
          <label htmlFor="place-name" className="font-jua text-base">
            장소 이름
          </label>

          <input
            id="place-name"
            type="text"
            value={placeName}
            onChange={(e) => setPlaceName(e.target.value)}
            maxLength={40}
            placeholder="장소 이름을 입력해 주세요"
            autoComplete="off"
            required
            className="mt-2 h-12 w-full rounded-2xl border border-[#E8E1D8] px-4 text-base outline-none placeholder:text-sm placeholder:text-[#9A928B] focus:border-[#568849]"
          />
        </div>

        <section className="mt-4">
          <h2 className="font-jua text-base">사진 · 설명</h2>

          <div className="mt-2 flex items-center gap-2">
            <label className="flex h-[72px] w-[72px] shrink-0 cursor-pointer touch-manipulation items-center justify-center rounded-2xl border border-[#E8E1D8] bg-[#F3F3F1] text-[#9A928B] transition duration-150 hover:bg-[#E9E9E7] motion-safe:active:scale-95 focus-within:ring-2 focus-within:ring-[#568849]">
              <input
                type="file"
                accept="image/jpeg,image/png,image/gif"
                aria-label={photo ? "사진 변경" : "사진 첨부"}
                onChange={handlePhotoChange}
                className="sr-only"
              />

              <Camera size={22} strokeWidth={1.8} aria-hidden="true" />
            </label>

            {photo && (
              <div className="relative h-[72px] w-[72px] shrink-0">
                <img
                  src={photo.url}
                  alt="첨부한 장소 사진"
                  onError={() => {
                    setPhoto(null);
                    setPhotoError("사진을 불러올 수 없어요.");
                  }}
                  className="h-full w-full rounded-2xl object-cover"
                />

                <button
                  type="button"
                  aria-label="첨부 사진 삭제"
                  onClick={() => {
                    setPhoto(null);
                    setPhotoError("");
                  }}
                  className="absolute -top-1 -right-1 flex h-6 w-6 cursor-pointer touch-manipulation items-center justify-center rounded-full bg-[#101010] text-white transition motion-safe:active:scale-90 focus-visible:outline-2"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          {photoError && (
            <p role="alert" className="mt-2 text-xs text-red-500">
              {photoError}
            </p>
          )}

          <textarea
            aria-label="장소 설명"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={200}
            placeholder="이 장소만의 특별한 꿀팁을 알려주세요."
            rows={3}
            required
            className="mt-2 w-full resize-none rounded-2xl border border-[#E8E1D8] px-4 py-3 text-base outline-none placeholder:text-sm placeholder:text-[#9A928B] focus:border-[#568849]"
          />
        </section>

        <div className="mt-auto pt-4">
          <div className="flex items-center gap-2 rounded-xl bg-[#D3F9DF] px-3 py-3 text-[11px] text-[#568849]">
            <Check size={17} className="shrink-0" aria-hidden="true" />
            3명이 확인하면 정식 핀으로 등록돼요
          </div>

          <button
            type="button"
            disabled={!isFormValid || saving}
            onClick={submit}
            aria-describedby="report-status"
            className="mt-3 h-[52px] w-full rounded-full bg-[#101010] font-jua text-base text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            {saving ? (
              <span className="flex items-center justify-center gap-2">
                <LoaderCircle
                  size={18}
                  className="motion-safe:animate-spin"
                  aria-hidden="true"
                />
                보내는 중…
              </span>
            ) : (
              "제보하기"
            )}
          </button>

          <p
            id="report-status"
            role="status"
            className="mt-2 text-center text-[11px] text-[#9A928B]"
          >
            {isFormValid
              ? "사진이 없으면 등록된 장소의 3D 장면을 보여줘요."
              : "카테고리, 장소 이름, 설명을 입력해 주세요."}
          </p>
        </div>
      </div>
    </main>
  );
}
