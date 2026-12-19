// 데모 데이터 넣기용 내부 페이지 (/admin/posts). 장소 18m 안이면 그 장소 글, 아니면 카테고리를 골라 새 장소를 만들고 거기에 글
import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { api } from "../api";
import type { Place } from "../types/place";
import MapPick from "../components/admin/MapPick";
import AdminTokenInput, { adminHeaders } from "../components/admin/AdminToken";
import { placeCategories } from "../constants/placeCategories";
import { SPOTS } from "../constants/spots";

const START = { x: 70, z: 60 };
const SNAP_M = 18; // 서버가 장소 글을 받는 거리
const TAGS = ["친구랑", "혼밥", "데이트"];
const input = "w-full rounded-lg border px-3 py-2";

export default function AdminPostPage() {
  const [places, setPlaces] = useState<Place[]>([]);
  const [focus, setFocus] = useState(START);
  const [at, setAt] = useState(START);
  const [text, setText] = useState("");
  const [tag, setTag] = useState("");
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("food");
  useEffect(() => { api<Place[]>("places").then(setPlaces).catch(() => toast.error("장소를 불러오지 못했어요.")); }, []);

  const [near] = places
    .filter((p) => p.x != null && p.z != null)
    .map((p) => ({ ...p, d: Math.hypot(p.x! - at.x, p.z! - at.z) }))
    .filter((p) => p.d <= SNAP_M)
    .sort((a, b) => a.d - b.d);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const headers = { "Content-Type": "application/json" };
      const place = near ?? await api<Place>("places", { method: "POST", headers: adminHeaders(),
        body: JSON.stringify({ name, category, x: Math.round(at.x), z: Math.round(at.z) }) });
      if (!near) {
        setPlaces((all) => [...all, place]);
        SPOTS[place.id] = { name: place.name, x: place.x!, z: place.z! };
      }
      const body = JSON.stringify({ text: text.trim(), tag: tag || null, x: place.x, z: place.z });
      await api(`places/${place.id}/posts`, { method: "POST", headers, body });
      toast.success(`${place.name}에 글을 남겼어요.`);
      setText("");
      setName("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "글을 등록하지 못했어요.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="mx-auto max-w-lg space-y-4 p-6">
      <h1 className="text-2xl font-bold">게시글 쓰기 (데모용)</h1>
      <p className="text-sm">장소 근처에 핀을 두면 그 장소 글, 아니면 카테고리를 골라 새 장소를 만들어요. 글쓴이는 이 브라우저 프로필 닉네임으로 올라가요. <Link className="underline" to="/admin/missions">미션 추가</Link></p>
      <AdminTokenInput />
      <label className="block">바로 가기
        <select className={input} value="" onChange={(e) => { const p = places.find((p) => p.id === e.target.value); if (p?.x != null && p.z != null) setFocus({ x: p.x, z: p.z }); }}>
          <option value="">장소로 지도 옮기기</option>
          {places.filter((p) => p.x != null).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>
      <MapPick focus={focus} onChange={setAt} label={near ? `${near.name}(${placeCategories[near.category].label})에 글이 올라가요` : "이 자리에 새 장소를 만들어요"} />
      <form onSubmit={submit} className="space-y-3">
        {!near && (
          <div className="flex gap-2">
            <label className="flex-1">새 장소 이름<input className={input} required maxLength={40} value={name} onChange={(e) => setName(e.target.value)} /></label>
            <label className="w-32">카테고리
              <select className={input} value={category} onChange={(e) => setCategory(e.target.value)}>
                {Object.entries(placeCategories).filter(([k]) => k !== "senior").map(([k, c]) => <option key={k} value={k}>{c.label}</option>)}
              </select>
            </label>
          </div>
        )}
        <label className="block">내용<textarea className={input} required maxLength={120} value={text} onChange={(e) => setText(e.target.value)} /></label>
        <label className="block">태그
          <select className={input} value={tag} onChange={(e) => setTag(e.target.value)}>
            <option value="">없음</option>
            {TAGS.map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
        <button disabled={saving || !text.trim()} className="w-full rounded-full bg-green-600 py-3 font-bold text-white disabled:opacity-50">
          {saving ? "올리는 중…" : "글 올리기"}
        </button>
      </form>
    </main>
  );
}
