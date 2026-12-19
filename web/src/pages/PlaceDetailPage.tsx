import { useEffect, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { ChevronLeft, Crown, Gamepad2, Heart } from "lucide-react";
import type { Place } from "../types/place";
import { api, put } from "../api";
import { toast } from "sonner";
import { SPOTS } from "../constants/spots";
import { placeCategories } from "../constants/placeCategories";

type Tip = { id: string; emoji: string; text: string; likes: number; author: string; senior: boolean };
type Detail = { place: Place; posts: Tip[]; liked: boolean };

/** 03' 장소 상세: 대표 사진 + 바텀시트 (Figma). 사진이 없으면 3D에서 찍은 장면(public/shots) */
export default function PlaceDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const [detail, setDetail] = useState<Detail>();
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    api<Detail>(`places/${encodeURIComponent(id)}`, { signal: controller.signal })
      .then(setDetail)
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [id]);

  if (failed) return <Navigate to="/board" replace />;
  if (!detail || detail.place.id !== id) return <p role="status" className="p-6">장소를 불러오고 있어요.</p>;
  const { place, posts: list, liked } = detail;
  async function toggleFavorite() {
    if (saving || !detail) return;
    setSaving(true);
    try {
      const result = await put<{ liked: boolean }>(`places/${encodeURIComponent(id)}/favorite`, { liked: !liked });
      setDetail({ ...detail, liked: result.liked });
    } catch {
      toast.error("찜 상태를 저장하지 못했어요.");
    } finally {
      setSaving(false);
    }
  }

  const photo = place.imageUrl ?? (place.shotId ? `${import.meta.env.BASE_URL}shots/${place.shotId}.jpg` : null);
  const { label, Icon } = placeCategories[place.category];
  return (
    <section className="relative mx-auto flex h-dvh w-full max-w-[480px] flex-col overflow-hidden bg-[#F3F3F1] font-noto text-[#453731]">
      <div className="relative h-[44%] shrink-0 bg-[#DCE3EF]">
        {!photo || photoFailed ? (
          <div className="flex h-full items-center justify-center text-[#7C8AA8]">
            <Icon size={48} aria-hidden="true" />
          </div>
        ) : (
          <img
            src={photo}
            alt={`${place.name} 대표 사진`}
            onError={() => setPhotoFailed(true)}
            className="h-full w-full object-cover"
          />
        )}
        {photo && !place.imageUrl && !photoFailed && (
          <span className="absolute bottom-8 left-4 rounded-full bg-black/45 px-2.5 py-1 text-[10px] text-white">
            3D 캠퍼스 장면
          </span>
        )}
        <button
          type="button"
          aria-label="뒤로"
          onClick={() => navigate(-1)}
          className="absolute top-4 left-4 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white shadow-sm focus-visible:outline-2"
        >
          <ChevronLeft size={22} aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="찜하기"
          aria-pressed={liked}
          disabled={saving}
          onClick={toggleFavorite}
          className="absolute top-4 right-4 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white shadow-sm focus-visible:outline-2"
        >
          <Heart
            size={19}
            className={liked ? "fill-[#E5576F] text-[#E5576F]" : ""}
            aria-hidden="true"
          />
        </button>
      </div>

      <div className="-mt-5 flex min-h-0 flex-1 flex-col rounded-t-[28px] bg-white px-5 pt-3">
        <span className="mx-auto mb-3 block h-1.5 w-12 rounded-full bg-[#E4E0DC]" />
        <h1 className="font-jua text-2xl">{place.name}</h1>
        <p className="mt-1 text-xs text-[#948B84]">
          {label} · {place.description}
        </p>

        <h2 className="mt-5 text-sm font-bold">선배 추천 글</h2>
        <ul className="mt-2 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pb-2">
          {list.map((p) => (
            <li key={p.id} className="rounded-2xl bg-[#F7F6F4] px-4 py-3">
              <p className="flex items-center gap-1.5 text-[11px] text-[#948B84]">
                {p.senior && (
                  <span className="flex items-center gap-0.5 rounded-full bg-[#9BF0B0] px-1.5 py-0.5 text-[9px] font-medium text-[#347447]">
                    <Crown size={10} aria-hidden="true" />
                    선배
                  </span>
                )}
                {p.author}
                <span className="ml-auto">♥ {p.likes}</span>
              </p>
              <p className="mt-1 text-sm">
                {p.emoji} {p.text}
              </p>
            </li>
          ))}
          {list.length === 0 && (
            <li className="py-8 text-center text-sm text-[#948B84]">
              아직 등록된 추천 글이 없어요.
            </li>
          )}
        </ul>

        {SPOTS[place.id] && (
          <div className="shrink-0 pt-2 pb-5">
            <button
              type="button"
              onClick={() => navigate(`/explore?place=${place.id}`)}
              className="flex h-13 w-full cursor-pointer touch-manipulation items-center justify-center gap-2 rounded-full bg-[#39D65A] font-jua text-lg text-white focus-visible:outline-2"
            >
              <Gamepad2 size={22} aria-hidden="true" />
              3D 공간 들어가기
            </button>
            <p className="mt-2 text-center text-[11px] text-[#948B84]">
              이 장소 앞에서 캐릭터가 시작해요
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
