import { useState } from "react";
import type { FormEvent } from "react";
import { Map, Star, RefreshCw } from "lucide-react";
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
  const [name, setName] = useState("");
  const [role, setRole] = useState<Role | null>(null);
  const [character, setCharacter] = useState<Character>("rabbit");

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!name.trim() || !role) return;

    onStart({ name: name.trim(), role, character });
  };

  return (
    <main className="mx-auto h-dvh w-full max-w-[480px] overflow-y-auto bg-white font-noto text-[#453731]">
      <form
        onSubmit={handleSubmit}
        className="flex min-h-full flex-col px-6 pt-10 pb-[max(32px,env(safe-area-inset-bottom))]"
      >
        <h1 className="font-jua text-[26px] leading-[1.3]">
          함께 탐험할
          <br />
          캠퍼스 친구예요
        </h1>

        <p className="mt-2 text-[13px] leading-relaxed text-[#9A928B]">
          미션을 깨면 옷과 소품을 얻어 꾸밀 수 있어요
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
