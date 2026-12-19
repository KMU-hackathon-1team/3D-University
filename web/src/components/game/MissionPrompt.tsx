import { useEffect, useState } from "react";
import { toast } from "sonner";
import { api, put, type Mission, type Today } from "../../api";
import { focus, greet } from "../../scene/Player";

const labels = { PHOTO: "사진 찍기", VISIT: "방문 확인", GREET: "인사하기" };

export default function MissionPrompt({ capture }: { capture: () => string }) {
  const [data, setData] = useState<Today>();
  const [near, setNear] = useState<string>();
  const [later, setLater] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [photo, setPhoto] = useState("");
  const target = new URLSearchParams(location.search).get("mission");

  useEffect(() => {
    const controller = new AbortController();
    api<Today>("missions", { signal: controller.signal }).then(setData).catch(() => {
      if (!controller.signal.aborted) toast.error("미션을 불러오지 못했어요.");
    });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!data) return;
    const timer = window.setInterval(() => {
      const nearby = data.items.filter(m => !m.done &&
        Math.hypot(focus.x - m.x, focus.z - m.z) <= data.radiusMeters);
      if (later.some(id => !nearby.some(m => m.id === id))) {
        setLater(later.filter(id => nearby.some(m => m.id === id)));
      }
      const available = nearby.filter(m => !later.includes(m.id));
      const next = available.find(m => m.id === target) ?? available[0];
      if (next && !busy && !photo && document.pointerLockElement) document.exitPointerLock();
      setNear(next?.id);
    }, 300);
    return () => clearInterval(timer);
  }, [data, later, target, busy, photo]);

  const current = data?.items.find(m => m.id === near);
  async function perform(m: Mission) {
    if (busy || !data) return;
    setBusy(true);
    try {
      const pos = { x: focus.x, z: focus.z };
      if (!m.started) {
        const started = await put<Mission>(`missions/${m.id}/start`, pos);
        setData({ ...data, items: data.items.map(i => i.id === m.id ? started : i) });
        return;
      }
      const image = m.action === "PHOTO" ? capture() : "";
      if (m.action === "GREET") greet();
      await put(`missions/${m.id}/complete`, { ...pos, action: m.action });
      setPhoto(image);
      setData({ ...data, items: data.items.map(i => i.id === m.id ? { ...i, done: true } : i) });
      toast.success(m.title + " · 완료!");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "미션 처리에 실패했어요.");
      api<Today>("missions").then(setData).catch(() => {});
    } finally {
      setBusy(false);
    }
  }

  if (photo) return (
    <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-black/70 p-6">
      <img className="max-h-[70%] rounded-2xl" alt="미션 기념사진" src={photo} />
      <div className="flex gap-5 font-bold text-white">
        <a download="campus.jpg" href={photo}>사진 저장</a>
        <button onClick={() => setPhoto("")}>닫기</button>
      </div>
    </div>
  );
  if (!current) return null;
  return (
    <aside className="absolute inset-x-5 bottom-44 z-20 rounded-3xl bg-white p-5 font-noto text-[#453731] shadow-lg" aria-live="polite">
      <p className="text-xs font-bold text-green-700">{current.emoji} {current.started ? "미션 진행 중" : "미션 도착!"}</p>
      <h2 className="mt-1 font-jua text-xl">{current.title}</h2>
      <p className="mt-1 text-sm">{current.description}</p>
      <div className="mt-4 flex gap-3 font-bold">
        <button className="flex-1 rounded-full bg-stone-100 py-3" disabled={busy}
          onClick={() => setLater([...later, current.id])}>나중에</button>
        <button className="flex-1 rounded-full bg-[#39D65A] py-3" disabled={busy}
          onClick={() => perform(current)}>{busy ? "처리 중…" : current.started ? labels[current.action] : "미션 시작"}</button>
      </div>
    </aside>
  );
}
