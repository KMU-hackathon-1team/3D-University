import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Camera, MapPin, Plus, X } from "lucide-react";
import { toast } from "sonner";
import CampusMap from "../components/map/CampusMap";
import { SPOTS } from "../constants/spots";
import { placeCategories } from "../constants/placeCategories";
import type { PlaceCategory } from "../types/place";

import { api } from "../api";

const SNAP_M = 30; // 핀이 이 거리 안이면 그 장소로 맞춤
const categories = Object.keys(placeCategories).filter(
  (k) => k !== "senior",
) as PlaceCategory[];

/** 지도 가운데 지점에서 가까운 장소들 (가까운 순) */
function nearby(x: number, z: number) {
  return Object.entries(SPOTS)
    .map(([id, s]) => ({ id, ...s, d: Math.hypot(s.x - x, s.z - z) }))
    .sort((a, b) => a.d - b.d);
}

export default function ReportPage() {
  const navigate = useNavigate();
  const [focus, setFocus] = useState({ x: 70, z: 60 });
  const [center, setCenter] = useState(focus);
  const [forceNew, setForceNew] = useState(false);
  const [category, setCategory] = useState<PlaceCategory>("food");
  const [name, setName] = useState("");
  const [memo, setMemo] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);

  const [file, setFile] = useState<File>();
  const [saving, setSaving] = useState(false);
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo); }, [photo]);

  const near = nearby(center.x, center.z);
  const snapped = !forceNew && near[0].d < SNAP_M ? near[0] : null;
  const canSubmit = name.trim().length > 0;

  const pick = (id: string) => {
    setForceNew(false);
    setFocus({ x: SPOTS[id].x, z: SPOTS[id].z });
  };

  const submit = async () => {
    if (saving || !canSubmit) return;
    const at = snapped ?? center;
    const body = new FormData();
    if (snapped) body.set("placeId", snapped.id);
    body.set("x", String(at.x));
    body.set("z", String(at.z));
    body.set("category", category);
    body.set("name", name.trim());
    body.set("memo", memo.trim());
    if (file) body.set("photo", file);
    setSaving(true);
    try {
      await api("place-reports", { method: "POST", body });
      toast.success("제보했어요! 확인되면 지도에 핀이 생겨요");
      navigate("/", { replace: true });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "제보에 실패했어요.");
    } finally {
      setSaving(false);
    }
  };
  return (
    <section className="mx-auto flex h-dvh w-full max-w-[480px] flex-col overflow-y-auto bg-[#F3F3F1] px-5 pt-5 pb-6 font-noto text-[#453731]">
      <header className="flex h-10 items-center gap-3">
        <button
          type="button"
          aria-label="닫기"
          onClick={() => navigate(-1)}
          className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full focus-visible:outline-2"
        >
          <X size={22} aria-hidden="true" />
        </button>
        <h1 className="font-jua text-xl">숨은 명소 제보</h1>
      </header>

      <div className="relative mt-3 h-[230px] shrink-0 overflow-hidden rounded-[20px] ring-1 ring-[#E4E0DC]">
        <CampusMap
          focus={focus}
          onScroll={(c) => setCenter(c)}
          className="h-full w-full"
        />
        {/* 지도는 움직이고 핀은 가운데 고정 */}
        <MapPin
          size={36}
          strokeWidth={2}
          className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-full fill-[#39D65A] text-[#1E7A35]"
          aria-hidden="true"
        />
        <p className="pointer-events-none absolute inset-x-8 bottom-3 rounded-full bg-white/90 py-1.5 text-center text-[11px]">
          지도를 움직여 핀 위치를 맞춰요
        </p>
      </div>

      <p
        className="mt-3 rounded-2xl bg-[#ECFDF1] px-4 py-2.5 text-xs font-bold text-[#267C48] ring-1 ring-[#9BF0B0]"
        aria-live="polite"
      >
        {snapped
          ? `📍 ${snapped.name} 근처로 맞춰졌어요`
          : "📍 새 장소로 등록돼요"}
      </p>

      <h2 className="mt-4 text-sm font-bold">가까운 장소</h2>
      <div className="mt-2 flex flex-wrap gap-2">
        {near.slice(0, 2).map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={snapped?.id === s.id}
            onClick={() => pick(s.id)}
            className={`h-9 cursor-pointer rounded-full px-4 text-xs font-medium focus-visible:outline-2 ${
              snapped?.id === s.id
                ? "bg-[#2B2522] text-white"
                : "bg-white ring-1 ring-[#E4E0DC]"
            }`}
          >
            {s.name}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={!snapped}
          onClick={() => setForceNew(true)}
          className={`flex h-9 cursor-pointer items-center gap-1 rounded-full px-4 text-xs font-medium focus-visible:outline-2 ${
            !snapped ? "bg-[#2B2522] text-white" : "bg-white ring-1 ring-[#E4E0DC]"
          }`}
        >
          <Plus size={13} aria-hidden="true" />새 장소로 등록
        </button>
      </div>

      <h2 className="mt-4 text-sm font-bold">카테고리</h2>
      <div className="mt-2 flex flex-wrap gap-2">
        {categories.map((c) => {
          const { label, Icon } = placeCategories[c];
          return (
            <button
              key={c}
              type="button"
              aria-pressed={category === c}
              onClick={() => setCategory(c)}
              className={`flex h-9 cursor-pointer items-center gap-1 rounded-full px-3.5 text-xs font-medium focus-visible:outline-2 ${
                category === c
                  ? "bg-[#2B2522] text-white"
                  : "bg-white ring-1 ring-[#E4E0DC]"
              }`}
            >
              <Icon size={14} aria-hidden="true" />
              {label}
            </button>
          );
        })}
      </div>

      <label htmlFor="report-name" className="mt-4 text-sm font-bold">
        장소 이름
      </label>
      <input
        id="report-name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={40}
        placeholder="예: 공학관 뒤 벤치 (고양이 구역)"
        className="mt-2 h-12 rounded-2xl bg-white px-4 text-base outline-none ring-1 ring-[#E4E0DC] placeholder:text-sm placeholder:text-[#B2A9A2] focus:ring-[#568849]"
      />

      <h2 className="mt-4 text-sm font-bold">사진 · 설명</h2>
      <div className="mt-2 flex gap-2">
        <label className="relative flex h-24 w-24 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-2xl bg-[#E7E4E0] focus-within:outline-2">
          {photo ? (
            <img src={photo} alt="고른 사진" className="h-full w-full object-cover" />
          ) : (
            <Camera size={24} className="text-[#8E827A]" aria-hidden="true" />
          )}
          <input
            type="file"
            accept="image/jpeg,image/png,image/gif"
            aria-label="사진 고르기"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) { setFile(f); setPhoto(URL.createObjectURL(f)); }
            }}
          />
        </label>
        <textarea
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
          maxLength={200}
          aria-label="설명"
          placeholder="예: 점심시간쯤 치즈냥이 자주 와요"
          className="h-24 min-w-0 flex-1 resize-none rounded-2xl bg-white p-3 text-base outline-none ring-1 ring-[#E4E0DC] placeholder:text-sm placeholder:text-[#B2A9A2] focus:ring-[#568849]"
        />
      </div>
      <p className="mt-1 text-[11px] text-[#948B84]">
        JPG, PNG, GIF를 5MB까지 올릴 수 있어요. 사진이 없으면 등록된 장소의 3D 장면을 사용해요.
      </p>

      <button
        type="button"
        disabled={!canSubmit || saving}
        onClick={submit}
        className="mt-6 h-13 shrink-0 cursor-pointer rounded-full bg-[#2B2522] font-jua text-lg text-white focus-visible:outline-2 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {saving ? "보내는 중…" : "제보하기"}
      </button>
      <p className="mt-2 text-center text-[11px] text-[#948B84]">
        저장할 때 장소 id와 지도 위경도·3D 좌표가 함께 저장돼요
      </p>
    </section>
  );
}
