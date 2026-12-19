import type { Mission } from "../../api";

type Props = {
  mission: Mission;
  saving: boolean;
  dismiss: () => void;
  complete: () => void;
};

/** 미션 장소의 복슬이가 통통 튀며 미션을 말해 줌 (말풍선은 화면 UI) */
export default function MissionPrompt({ mission, saving, dismiss, complete }: Props) {
  return (
    <div className="absolute inset-x-4 top-48 z-30 flex items-start gap-2" aria-live="polite">
      <img src={import.meta.env.BASE_URL + "models/boksl.png"} alt="" className="h-20 w-20 shrink-0 animate-bounce drop-shadow-md motion-reduce:animate-none" />
      <div className="relative min-w-0 flex-1 rounded-[24px] rounded-tl-md bg-white p-4 text-[#453731] shadow-lg">
        <p className="text-xs font-bold text-green-700">복슬이 · {mission.emoji} 미션 도착!</p>
        <h2 className="mt-1 font-jua text-xl">{mission.title}</h2>
        <p className="mt-1 text-sm">{mission.description}. 같이 해 볼래?</p>
        <div className="mt-4 flex gap-2 text-sm font-bold">
          <button className="flex-1 rounded-full bg-stone-100 py-3" disabled={saving} onClick={dismiss}>나중에</button>
          <button className="flex-[2] rounded-full bg-[#39D65A] py-3" disabled={saving} onClick={complete}>
            {saving ? "처리 중…" : mission.action === "PHOTO" ? "사진 찍고 완료" : mission.action === "GREET" ? "인사하고 완료" : "미션 완료하기"}
          </button>
        </div>
      </div>
    </div>
  );
}
