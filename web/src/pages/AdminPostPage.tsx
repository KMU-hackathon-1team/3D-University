// 데모 데이터 넣기용 내부 페이지 (/admin/posts). 장소 18m 안이면 그 장소 글, 아니면 카테고리를 골라 새 장소를 만들고 거기에 글
// 사진을 안 고르면 새 장소는 3D 장면(그 자리에서 가까운 건물 쪽)을 찍어 사진으로 씀. 아래 목록에서 장소·글 수정/삭제
// shortcut: 수정·삭제·사진은 실제 서버(VITE_USE_API=1)에서만 됨, 목업 모드는 추가만
import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { api, type Detail, type Pin } from "../api";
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
  const [photo, setPhoto] = useState<File | null>(null);
  const [fileKey, setFileKey] = useState(0);
  const [posts, setPosts] = useState<Record<string, Detail["posts"]>>({});
  const [pins, setPins] = useState<Pin[]>([]);
  const [shooting, setShooting] = useState<{ id: string; x: number; z: number } | null>(null);

  const load = async () => {
    try {
      const all = await api<Place[]>("places");
      setPlaces(all);
      api<Pin[]>("pins").then(setPins).catch(() => {});
      const details = await Promise.all(all.map((p) => api<Detail>(`places/${p.id}?limit=200`).catch(() => null)));
      setPosts(Object.fromEntries(details.filter((d) => d).map((d) => [d!.place.id, d!.posts])));
    } catch {
      toast.error("장소를 불러오지 못했어요.");
    }
  };
  useEffect(() => { load(); }, []);

  // 3D 장면 사진: /explore?shot=… 을 iframe 으로 띄우면 찍어서 올리고 알려 줌
  useEffect(() => {
    if (!shooting) return;
    const done = (ok: boolean) => {
      toast[ok ? "success" : "error"](ok ? "3D 장면 사진을 넣었어요." : "3D 사진을 넣지 못했어요. 토큰을 확인해 주세요.");
      setShooting(null);
      load();
    };
    const onMessage = (e: MessageEvent) => { if (e.origin === location.origin && e.data?.shot === shooting.id) done(!!e.data.ok); };
    window.addEventListener("message", onMessage);
    const timer = setTimeout(() => done(false), 120000);
    return () => { window.removeEventListener("message", onMessage); clearTimeout(timer); };
  }, [shooting]);

  const token = () => ({ "X-Admin-Token": adminHeaders()["X-Admin-Token"] });
  const call = async (path: string, init: RequestInit, ok: string) => {
    try {
      await api(path, init);
      toast.success(ok);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "처리하지 못했어요.");
    }
  };
  const upload = (id: string, file: File) => {
    const body = new FormData();
    body.append("photo", file);
    return api(`places/${id}/photo`, { method: "POST", headers: token(), body });
  };
  const editPlace = (p: Place, change: object) =>
    call(`places/${p.id}`, { method: "PATCH", headers: adminHeaders(), body: JSON.stringify(change) }, "장소를 고쳤어요.");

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
      if (photo) await upload(place.id, photo).catch(() => toast.error("사진은 올리지 못했어요. JPG·PNG·GIF 5MB 이하만 돼요."));
      else if (!near) setShooting({ id: place.id, x: place.x!, z: place.z! });
      setText("");
      setName("");
      setPhoto(null);
      setFileKey((k) => k + 1);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "글을 등록하지 못했어요.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="mx-auto max-w-lg space-y-4 p-6">
      <h1 className="text-2xl font-bold">게시글 관리 (데모용)</h1>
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
        <label className="block">사진 (선택, 장소 사진으로 들어가요. 새 장소인데 안 고르면 3D 장면을 찍어 넣어요)
          <input key={fileKey} type="file" accept="image/jpeg,image/png,image/gif" className={input} onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
        </label>
        <button disabled={saving || !text.trim()} className="w-full rounded-full bg-green-600 py-3 font-bold text-white disabled:opacity-50">
          {saving ? "올리는 중…" : "글 올리기"}
        </button>
      </form>

      {shooting && (
        <section className="space-y-1">
          <p className="text-sm">3D 장면 사진을 찍는 중이에요… (최대 1분쯤)</p>
          <iframe title="3D 사진 찍기" className="h-48 w-full rounded-lg border" src={`/explore?shot=${encodeURIComponent(shooting.id)}&x=${shooting.x}&z=${shooting.z}`} />
        </section>
      )}

      <section className="space-y-3">
        <h2 className="font-bold">장소·글 {places.length}곳</h2>
        {places.map((p) => (
          <article key={p.id} className="space-y-2 rounded-xl border p-3 text-sm">
            <div className="flex gap-3">
              {p.imageUrl ? <img src={p.imageUrl} alt="" className="h-16 w-20 rounded object-cover" /> : <div className="h-16 w-20 rounded bg-gray-100" />}
              <div className="min-w-0 flex-1">
                <b>{p.name}</b> <span className="text-gray-500">({p.id})</span>
                <select className="mt-1 block rounded border px-2 py-1" value={p.category} onChange={(e) => editPlace(p, { category: e.target.value })}>
                  {Object.entries(placeCategories).filter(([k]) => k !== "senior").map(([k, c]) => <option key={k} value={k}>{c.label}</option>)}
                </select>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="rounded border px-2 py-1" onClick={() => { const n = prompt("장소 이름", p.name); if (n?.trim()) editPlace(p, { name: n }); }}>이름 수정</button>
              <label className="cursor-pointer rounded border px-2 py-1">사진 바꾸기
                <input type="file" accept="image/jpeg,image/png,image/gif" className="hidden" onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) upload(p.id, f).then(() => { toast.success("사진을 바꿨어요."); load(); }, (err) => toast.error(err.message));
                }} />
              </label>
              <button type="button" className="rounded border px-2 py-1" disabled={!!shooting || p.x == null} onClick={() => setShooting({ id: p.id, x: p.x!, z: p.z! })}>3D 사진 찍기</button>
              <button type="button" className="rounded border border-red-300 px-2 py-1 text-red-600" onClick={() => {
                if (confirm(`${p.name} 장소와 글을 모두 지울까요?`)) call(`places/${p.id}`, { method: "DELETE", headers: token() }, "장소를 지웠어요.");
              }}>장소 삭제</button>
            </div>
            <ul className="space-y-1">
              {(posts[p.id] ?? []).map((t) => (
                <li key={t.id} className="flex items-center gap-2">
                  <span className="flex-1">{t.text} <span className="text-gray-500">· {t.author}</span></span>
                  <button type="button" className="underline" onClick={() => {
                    const v = prompt("글 내용", t.text);
                    if (v?.trim()) call(`places/${p.id}/posts/${t.id}`, { method: "PATCH", headers: adminHeaders(), body: JSON.stringify({ text: v }) }, "글을 고쳤어요.");
                  }}>수정</button>
                  <button type="button" className="text-red-600 underline" onClick={() => {
                    if (confirm("이 글을 지울까요?")) call(`places/${p.id}/posts/${t.id}`, { method: "DELETE", headers: token() }, "글을 지웠어요.");
                  }}>삭제</button>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </section>

      <section className="space-y-2 text-sm">
        <h2 className="font-bold">3D에서 장소 밖에 남긴 핀 글 {pins.length}개</h2>
        <ul className="space-y-1">
          {pins.map((t) => (
            <li key={t.id} className="flex items-center gap-2">
              <span className="flex-1">{t.text} <span className="text-gray-500">· {t.author} · ({Math.round(t.x)}, {Math.round(t.z)})</span></span>
              <select className="rounded border px-1 py-0.5" value={t.category ?? ""} aria-label="카테고리"
                onChange={(e) => call(`pins/${t.id}`, { method: "PATCH", headers: adminHeaders(), body: JSON.stringify({ category: e.target.value }) }, "카테고리를 바꿨어요.")}>
                <option value="">카테고리 없음</option>
                {Object.entries(placeCategories).filter(([k]) => k !== "senior").map(([k, c]) => <option key={k} value={k}>{c.label}</option>)}
              </select>
              <button type="button" className="underline" onClick={() => {
                const v = prompt("글 내용", t.text);
                if (v?.trim()) call(`pins/${t.id}`, { method: "PATCH", headers: adminHeaders(), body: JSON.stringify({ text: v }) }, "글을 고쳤어요.");
              }}>수정</button>
              <button type="button" className="text-red-600 underline" onClick={() => {
                if (confirm("이 글을 지울까요?")) call(`pins/${t.id}`, { method: "DELETE", headers: token() }, "글을 지웠어요.");
              }}>삭제</button>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
