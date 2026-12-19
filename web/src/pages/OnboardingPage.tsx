import { useState } from "react";
import type { FormEvent } from "react";
import { Map, Star, RefreshCw, ChevronLeft } from "lucide-react";
import type { Role, Character, OnboardingProfile } from "../types/user";
import CharacterPreview from "../components/CharacterPreview";

type Props = {
  onStart: (profile: OnboardingProfile) => void;
};

const roles = [
  {
    value: "freshman",
    title: "새내기",
    description: "캠퍼스를 탐험할래요",
    Icon: Map,
  },
  {
    value: "student",
    title: "재학생",
    description: "꿀팁을 알려줄래요",
    Icon: Star,
  },
] as const;

export default function OnboardingPage({ onStart }: Props) {
  const [step, setStep] = useState<"name" | "character">("name");
  const [name, setName] = useState("");
  const [role, setRole] = useState<Role | null>(null);
  const [character, setCharacter] = useState<Character>("rabbit");

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!name.trim() || !role) return;

    onStart({ name: name.trim(), role, character });
  };

  // 피그마 순서: 01_온보딩(닉네임) → 01 온보딩 캐릭터고르기
  if (step === "name") {
    return (
      <main className="mx-auto h-dvh w-full max-w-[480px] overflow-y-auto bg-[radial-gradient(ellipse_at_50%_35%,#FFFFFF_0%,#E9F6E1_55%,#CFE9C2_100%)] font-noto">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) setStep("character");
          }}
          className="flex min-h-full flex-col items-center px-6 pt-[84px] pb-[max(32px,env(safe-area-inset-bottom))] text-center"
        >
          <h1 className="font-jua text-[46px] leading-none text-[#2C6A1E]">찹싹맵</h1>
          <p className="mt-3 text-[15px] text-[#4F5A48]">붙었으니, 이제 학교에 찰싹</p>

          <img
            src="/images/chaprang.webp"
            alt="찹랑이"
            className="mt-10 aspect-square w-[160px]"
          />

          <p className="mt-6 w-full rounded-[22px] bg-white px-5 py-4 text-[15px] leading-relaxed text-[#1D211B] shadow-[0_2px_12px_rgba(63,138,44,0.08)]">
            <b className="text-[#3F8A2C]">합격 축하해!</b> 나는 찹랑이야. 찹쌀떡처럼 찰싹
            붙은 너를 축하하러 왔어. 선배들이 찍어 둔 캠퍼스 명소, 같이 찾으러 가자!
          </p>

          <div className="mt-auto w-full pt-8">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="닉네임 (예: 정릉 산책러)"
              maxLength={12}
              aria-label="닉네임"
              autoComplete="off"
              className="h-[49px] w-full rounded-[14px] border border-[#DDE3D6] bg-white px-4 text-base text-[#1D211B] outline-none placeholder:text-[#9AA094] focus:border-[#3F8A2C]"
            />
            <button
              type="submit"
              disabled={!name.trim()}
              className="mt-4 h-[52px] w-full cursor-pointer touch-manipulation rounded-[14px] bg-[#111111] text-base font-bold text-white transition-transform active:scale-[0.98] motion-reduce:transform-none focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
            >
              찹랑이랑 시작하기
            </button>
          </div>
        </form>
      </main>
    );
  }

  return (
    <main className="mx-auto h-dvh w-full max-w-[480px] overflow-y-auto bg-white font-noto text-[#453731]">
      <form
        onSubmit={handleSubmit}
        className="flex min-h-full flex-col px-6 pt-6 pb-[max(32px,env(safe-area-inset-bottom))]"
      >
        <button
          type="button"
          onClick={() => setStep("name")}
          aria-label="이전 화면"
          className="-ml-2 mb-4 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full focus-visible:outline-2"
        >
          <ChevronLeft size={22} aria-hidden="true" />
        </button>
        <h1 className="font-jua text-[26px] leading-[1.3]">
          함께 탐험할
          <br />
          캠퍼스 친구예요
        </h1>

        <p className="mt-2 text-[13px] leading-relaxed text-[#9A928B]">
          함께 캠퍼스를 걷고 오늘의 미션을 깨 봐요
        </p>

        <div className="relative mt-4 h-[216px] shrink-0 overflow-hidden rounded-[28px] bg-[#E9E9E9]">
          <CharacterPreview character={character} />

          <div className="absolute top-3 right-3 left-3 z-10 flex items-center justify-between gap-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="닉네임"
              maxLength={12}
              aria-label="캐릭터 이름"
              autoComplete="off"
              className="h-9 w-[100px] min-w-0 rounded-full bg-white text-center font-jua text-base outline-none placeholder:text-[#A8A8A8] focus:ring-1 focus:ring-[#568849]"
            />

            <button
              type="button"
              onClick={() =>
                setCharacter((prev) => (prev === "rabbit" ? "cat" : "rabbit"))
              }
              aria-label={`캐릭터 변경, 현재 ${character === "rabbit" ? "토끼" : "고양이"}`}
              className="flex h-9 shrink-0 cursor-pointer touch-manipulation items-center gap-1.5 rounded-full bg-white px-3 font-jua text-xs transition-transform active:scale-95 motion-reduce:transform-none focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <RefreshCw size={14} aria-hidden="true" />
              캐릭터 변경
            </button>
          </div>
        </div>

        <fieldset className="mt-7">
          <legend className="font-jua text-base">나는 이런 사람이에요</legend>

          <div className="mt-3 grid grid-cols-2 gap-2">
            {roles.map(({ value, title, description, Icon }) => (
              <label
                key={value}
                className={`relative flex min-h-[112px] min-w-0 cursor-pointer touch-manipulation flex-col items-start rounded-[22px] border p-3.5 transition-colors active:scale-[0.98] motion-reduce:transform-none has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 ${
                  role === value
                    ? "border-[#568849] bg-[#E9FFF2] ring-1 ring-[#568849]"
                    : "border-[#E8E1D8] bg-white"
                }`}
              >
                <input
                  type="radio"
                  name="role"
                  value={value}
                  checked={role === value}
                  onChange={() => setRole(value)}
                  className="sr-only"
                />

                <div
                  className={`mb-2 flex h-8 w-8 items-center justify-center rounded-full ${
                    role === value ? "bg-[#50E879]" : "bg-[#F5EFE7]"
                  }`}
                >
                  <Icon size={18} aria-hidden="true" />
                </div>

                <span className="font-jua text-base">{title}</span>

                <span className="mt-1 text-[11px] leading-relaxed text-[#9A928B]">
                  {description}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="mt-auto pt-8">
          <button
            type="submit"
            disabled={!name.trim() || !role}
            className="h-[52px] w-full cursor-pointer touch-manipulation rounded-full bg-[#101010] font-jua text-base text-white transition-transform active:scale-[0.98] motion-reduce:transform-none focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
          >
            탐험 시작하기
          </button>
        </div>
      </form>
    </main>
  );
}
