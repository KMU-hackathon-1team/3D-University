import { useEffect } from "react";
import { toast } from "sonner";

export type ShotTarget = { id: string; x: number; z: number; to: "places" | "missions" };

/** 관리 페이지 안에 3D(/explore?shot=…)를 띄워 그 자리에서 가까운 건물 쪽을 찍어 서버에 올림. 끝나면 onDone */
export default function ShotFrame({ target, onDone }: { target: ShotTarget; onDone: (ok: boolean) => void }) {
  useEffect(() => {
    const done = (ok: boolean) => {
      toast[ok ? "success" : "error"](ok ? "3D 장면 사진을 넣었어요." : "3D 사진을 넣지 못했어요. 토큰을 확인해 주세요.");
      onDone(ok);
    };
    const onMessage = (e: MessageEvent) => { if (e.origin === location.origin && e.data?.shot === target.id) done(!!e.data.ok); };
    window.addEventListener("message", onMessage);
    const timer = setTimeout(() => done(false), 120000);
    return () => { window.removeEventListener("message", onMessage); clearTimeout(timer); };
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="space-y-1">
      <p className="text-sm">3D 장면 사진을 찍는 중이에요… (1분쯤)</p>
      <iframe
        title="3D 사진 찍기"
        className="h-48 w-full rounded-lg border"
        src={`/explore?shot=${encodeURIComponent(target.id)}&to=${target.to}&x=${target.x}&z=${target.z}`}
      />
    </section>
  );
}
