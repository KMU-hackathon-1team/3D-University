import { useEffect, useRef, useState } from "react";
import { keys, stick } from "../../input";

const R = 44; // 조이스틱 손잡이가 움직이는 반경(px)

/** 게임 HUD 아래쪽: 왼쪽 조이스틱(이동), 오른쪽 점프·달리기 (Figma G2) */
export default function TouchControls() {
  const base = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [run, setRun] = useState(false);
  useEffect(() => () => { keys.ShiftLeft = false; }, []); // 자유 카메라로 바뀌어 사라질 때 달리기 끄기
  const held = useRef(false); // 손가락으로 잡고 있는 중

  // 키보드(WASD·방향키)로 움직여도 손잡이가 같이 움직이게
  useEffect(() => {
    let raf = 0, last = "";
    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (held.current) return;
      const x = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
      const y = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
      if (`${x},${y}` === last) return;
      last = `${x},${y}`;
      const d = Math.hypot(x, y) || 1;
      setKnob({ x: (x / d) * R, y: (y / d) * R });
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, []);

  const drag = (e: React.PointerEvent) => {
    held.current = true;
    const r = base.current!.getBoundingClientRect();
    let x = e.clientX - (r.left + r.width / 2);
    let y = e.clientY - (r.top + r.height / 2);
    const d = Math.hypot(x, y);
    if (d > R) [x, y] = [(x / d) * R, (y / d) * R];
    setKnob({ x, y });
    const dead = d < R * 0.2; // 살짝 닿은 건 무시
    stick.x = dead ? 0 : x / R;
    stick.y = dead ? 0 : -y / R;
  };
  const release = () => {
    held.current = false;
    setKnob({ x: 0, y: 0 });
    stick.x = stick.y = 0;
  };
  const jump = (on: boolean) => () => {
    keys.Space = on;
  };
  // 두 엄지가 조이스틱·점프에 있으니 누르고 있기 대신 한 번 눌러 켜고 끄기
  const toggleRun = () => {
    keys.ShiftLeft = !run;
    setRun(!run);
  };

  return (
    <>
      <div
        ref={base}
        role="presentation"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag(e);
        }}
        onPointerMove={(e) => e.buttons && drag(e)}
        onPointerUp={release}
        onPointerCancel={release}
        className="absolute bottom-8 left-6 z-20 h-[120px] w-[120px] touch-none rounded-full border-2 border-white/80 bg-white/35 backdrop-blur-sm select-none"
      >
        <div
          className="absolute top-1/2 left-1/2 h-12 w-12 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-md"
          style={{ marginLeft: knob.x, marginTop: knob.y }}
        />
      </div>

      <button
        type="button"
        aria-label="점프"
        onPointerDown={jump(true)}
        onPointerUp={jump(false)}
        onPointerCancel={jump(false)}
        onPointerLeave={jump(false)}
        className="absolute right-6 bottom-10 z-20 flex h-16 w-16 cursor-pointer touch-none items-center justify-center rounded-full border-2 border-white/80 bg-white/70 font-jua text-sm text-[#453731] shadow-sm select-none active:scale-95"
      >
        점프
      </button>

      <button
        type="button"
        aria-label="달리기"
        aria-pressed={run}
        onClick={toggleRun}
        className={`absolute right-24 bottom-6 z-20 flex h-14 w-14 cursor-pointer touch-none items-center justify-center rounded-full border-2 border-white/80 font-jua text-sm shadow-sm select-none active:scale-95 ${run ? "bg-[#453731] text-white" : "bg-white/70 text-[#453731]"}`}
      >
        달리기
      </button>
    </>
  );
}
