import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Camera, Check, MapPin, X } from "lucide-react";
import PlaceFilterBar from "../components/common/PlaceFilterBar";
import type { PlaceCategory } from "../types/place";

export default function PlaceReportPage() {
  const navigate = useNavigate();

  const [category, setCategory] = useState<PlaceCategory | null>(null);
  const [placeName, setPlaceName] = useState("");
  const [description, setDescription] = useState("");

  const isFormValid =
    category !== null &&
    placeName.trim().length > 0 &&
    description.trim().length > 0;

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
          <MapPin size={36} className="text-[#39D65A]" aria-hidden="true" />

          <span className="absolute bottom-3 rounded-full bg-white/90 px-4 py-2 text-[11px] text-[#675A52]">
            위치 선택은 지도 연동 후 가능해요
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
            placeholder="장소 이름을 입력해 주세요"
            autoComplete="off"
            required
            className="mt-2 h-12 w-full rounded-2xl border border-[#E8E1D8] px-4 text-base outline-none placeholder:text-sm placeholder:text-[#9A928B] focus:border-[#568849]"
          />
        </div>

        <section className="mt-4">
          <h2 className="font-jua text-base">사진 · 설명</h2>

          <button
            type="button"
            aria-label="사진 첨부"
            disabled
            className="mt-2 flex h-[72px] w-[72px] items-center justify-center rounded-2xl border border-[#E8E1D8] bg-[#F3F3F1] text-[#9A928B]"
          >
            <Camera size={22} strokeWidth={1.8} aria-hidden="true" />
          </button>

          <textarea
            aria-label="장소 설명"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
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
            disabled
            aria-describedby="report-status"
            className="mt-3 h-[52px] w-full rounded-full bg-[#101010] font-jua text-base text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            제보하기
          </button>

          <p
            id="report-status"
            role="status"
            className="mt-2 text-center text-[11px] text-[#9A928B]"
          >
            {isFormValid
              ? "등록은 지도 및 API 연동 후 가능해요."
              : "카테고리, 장소 이름, 설명을 입력해 주세요."}
          </p>
        </div>
      </div>
    </main>
  );
}
