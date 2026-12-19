import { useEffect, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import {
  Check,
  ChevronLeft,
  Clock,
  Crown,
  Gamepad2,
  Heart,
  Share2,
  Soup,
  Star,
  TrendingUp,
} from "lucide-react";
import { api, put, type Detail } from "../api";
import { toast } from "sonner";
import { SPOTS } from "../constants/spots";
import { placeCategories } from "../constants/placeCategories";
import storefront from "../assets/images/places/kkulsabal-tteokbokki-storefront.png";
import catCharacter from "../assets/images/cat-full-body.png";
import rabbitCharacter from "../assets/images/rabbit-full-body.png";

const tags = ["친구랑", "단체", "공강 시간"];

export default function PlaceDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();

  const [detail, setDetail] = useState<Detail>();
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    api<Detail>(`places/${encodeURIComponent(id)}`, {
      signal: controller.signal,
    })
      .then(setDetail)
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });

    return () => controller.abort();
  }, [id]);

  if (failed) return <Navigate to="/board" replace />;

  if (!detail || detail.place.id !== id) {
    return (
      <p role="status" className="p-6">
        장소를 불러오고 있어요.
      </p>
    );
  }

  const { place, posts: list, liked, info } = detail;

  async function toggleFavorite() {
    if (saving || !detail) return;

    setSaving(true);

    try {
      const result = await put<{ liked: boolean }>(
        `places/${encodeURIComponent(id)}/favorite`,
        { liked: !liked },
      );

      setDetail({ ...detail, liked: result.liked });
    } catch {
      toast.error("찜 상태를 저장하지 못했어요.");
    } finally {
      setSaving(false);
    }
  }

  const isTteokbokki = place.name === "꿀사발 떡볶이";

  const placeInfo = info
    ? [
        {
          label: "대표 메뉴",
          value: info.representativeMenu,
          description: null,
          Icon: Soup,
        },
        {
          label: "가격대",
          value: info.priceRange,
          description: null,
          Icon: Star,
        },
        {
          label: "영업시간",
          value: info.businessHours,
          description: info.hoursNote,
          Icon: Clock,
        },
      ]
    : [];

  const shotPhoto = place.shotId
    ? `${import.meta.env.BASE_URL}shots/${place.shotId}.jpg`
    : null;

  const photo = place.imageUrl ?? (isTteokbokki ? storefront : shotPhoto);

  const isShotPhoto = !place.imageUrl && !isTteokbokki && !!shotPhoto;

  const { label, Icon } = placeCategories[place.category];

  return (
    <section className="relative mx-auto flex h-dvh w-full max-w-[480px] flex-col overflow-hidden bg-white font-noto text-[#453731]">
      <div className="relative h-[28%] shrink-0 bg-[#DCE3EF]">
        {!photo || photoFailed ? (
          <div className="flex h-full items-center justify-center text-[#7C8AA8]">
            <Icon size={48} aria-hidden="true" />
          </div>
        ) : (
          <img
            src={photo}
            alt={`${place.name} 대표 사진`}
            onError={() => setPhotoFailed(true)}
            className="h-full w-full object-cover object-center"
          />
        )}

        {isShotPhoto && !photoFailed && (
          <span className="absolute bottom-8 left-4 rounded-full bg-black/45 px-2.5 py-1 text-[10px] text-white">
            3D 캠퍼스 장면
          </span>
        )}

        <header className="absolute inset-x-0 top-0 flex items-center justify-between px-5 pt-5">
          <button
            type="button"
            aria-label="뒤로 가기"
            onClick={() => navigate(-1)}
            className="flex h-10 w-10 cursor-pointer touch-manipulation items-center justify-center rounded-full bg-white shadow-sm transition duration-150 hover:bg-[#F3F3F1] motion-safe:hover:scale-105 motion-safe:active:scale-95 focus-visible:outline-2"
          >
            <ChevronLeft size={22} aria-hidden="true" />
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="찜하기"
              aria-pressed={liked}
              disabled={saving}
              onClick={toggleFavorite}
              className="flex h-10 w-10 cursor-pointer touch-manipulation items-center justify-center rounded-full bg-white shadow-sm transition duration-150 hover:bg-[#F3F3F1] motion-safe:hover:scale-105 motion-safe:active:scale-95 disabled:cursor-not-allowed focus-visible:outline-2"
            >
              <Heart
                size={20}
                strokeWidth={1.8}
                className={liked ? "fill-[#E5576F] text-[#E5576F]" : ""}
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              aria-label="공유하기"
              disabled
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-sm"
            >
              <Share2 size={20} strokeWidth={1.8} aria-hidden="true" />
            </button>
          </div>
        </header>
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-white">
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-5 pb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(place.badge === "senior" ||
              place.seniorRecommendationCount > 0) && (
              <span className="flex items-center gap-1 rounded-full bg-[#9BF0B0] px-3 py-1.5 text-[10px] font-medium text-[#347447]">
                <Crown size={12} aria-hidden="true" />
                {place.badge === "senior"
                  ? "선배 픽"
                  : `선배 추천 ${place.seniorRecommendationCount}`}
              </span>
            )}

            {place.badge === "hot" && (
              <span className="flex items-center gap-1 rounded-full bg-[#FCE0E5] px-3 py-1.5 text-[10px] font-medium text-[#AC6876]">
                <TrendingUp size={12} aria-hidden="true" />
                요즘 뜨는
              </span>
            )}
          </div>

          <h1 className="mt-3 font-noto text-xl font-bold">{place.name}</h1>

          <p className="mt-1 text-xs text-[#948B84]">
            {label} · {place.description}
          </p>

          {placeInfo.length > 0 && (
            <div className="mt-3 grid grid-cols-3 gap-2">
              {placeInfo.map(({ label, value, description, Icon }) => (
                <div
                  key={label}
                  className="min-w-0 rounded-2xl bg-[#F3F3F1] px-3 py-3.5"
                >
                  <div className="flex items-center gap-1 text-[10px] text-[#948B84]">
                    <Icon size={13} className="shrink-0" aria-hidden="true" />
                    {label}
                  </div>

                  <p className="mt-2 wrap-break-word text-xs font-bold">
                    {value}
                  </p>

                  {description && (
                    <p className="mt-1 text-[10px] leading-relaxed text-[#948B84]">
                      {description}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          {isTteokbokki && (
            <section className="mt-5">
              <h2 className="font-jua text-base">이럴 때 좋아요</h2>

              <div className="mt-2 flex flex-wrap gap-1.5">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="flex items-center gap-1 rounded-full bg-[#50E879] px-3 py-1.5 text-[11px] font-medium text-[#245D31]"
                  >
                    <Check size={12} strokeWidth={2.5} aria-hidden="true" />
                    {tag}
                  </span>
                ))}
              </div>
            </section>
          )}

          <ul className="mt-3 flex flex-col gap-3">
            {list.map((p) => (
              <li
                key={p.id}
                className="flex min-h-[144px] flex-col rounded-[24px] bg-[#F2F2F2] px-4 py-3.5"
              >
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="flex shrink-0 items-center gap-1 rounded-full bg-[#C9F8D8] px-2.5 py-1 text-[11px] font-medium text-[#453731]">
                    <Star size={14} strokeWidth={1.8} aria-hidden="true" />
                    선배 추천
                  </span>

                  <span className="text-[11px] text-[#948B84]">
                    닉네임: {p.author}
                  </span>

                  <span className="sr-only">좋아요 {p.likes}개</span>
                </div>

                <div className="mt-2 flex flex-1 items-center gap-4">
                  <div
                    className={`flex h-[82px] w-[72px] shrink-0 items-center justify-center rounded-[50%] ${
                      p.senior ? "bg-[#FFF5E5]" : "bg-[#FCE4E7]"
                    }`}
                  >
                    <img
                      src={p.senior ? catCharacter : rabbitCharacter}
                      alt=""
                      className="h-[74px] w-[66px] object-contain"
                    />
                  </div>

                  <p className="min-w-0 flex-1 wrap-break-word whitespace-pre-line text-sm leading-[1.6]">
                    {p.text}
                  </p>
                </div>
              </li>
            ))}

            {list.length === 0 && (
              <li className="py-8 text-center text-sm text-[#948B84]">
                아직 등록된 추천 글이 없어요.
              </li>
            )}
          </ul>
        </div>

        {SPOTS[place.id] && (
          <div className="shrink-0 bg-white px-5 pt-2 pb-[max(20px,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={() => navigate(`/explore?place=${place.id}`)}
              className="flex h-12 w-full cursor-pointer touch-manipulation items-center justify-center gap-2 rounded-full bg-[#91F4A6] font-jua text-base text-[#245D31] transition duration-150 hover:bg-[#79EE94] motion-safe:active:scale-[0.98] focus-visible:outline-2"
            >
              <Gamepad2 size={20} strokeWidth={1.8} aria-hidden="true" />
              3D로 들어가기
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
