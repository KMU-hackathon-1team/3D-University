import type { Mission } from "../../api";

type Props = {
  mission: Mission;
  saving: boolean;
  dismiss: () => void;
  complete: () => void;
};

export default function MissionPrompt({ mission, saving, dismiss, complete }: Props) {
  return (
    <div className="absolute inset-x-6 top-52 z-30 rounded-[24px] bg-white p-5 text-[#453731] shadow-lg" aria-live="polite">
      <p className="text-xs font-bold text-green-700">{mission.emoji} 미션 도착!</p>
      <h2 className="mt-1 font-jua text-xl">{mission.title}</h2>
      <p className="mt-1 text-sm">{mission.description}</p>
      <div className="mt-4 flex gap-3 font-bold">
        <button className="flex-1 rounded-full bg-stone-100 py-3" disabled={saving} onClick={dismiss}>나중에</button>
        <button className="flex-1 rounded-full bg-[#39D65A] py-3" disabled={saving} onClick={complete}>
          {saving ? "처리 중…" : mission.action === "PHOTO" ? "사진 찍고 완료" : mission.action === "GREET" ? "인사하고 완료" : "미션 완료하기"}
        </button>
      </div>
    </div>
  );
}
