// 데모 데이터 넣기용 내부 페이지 (/admin/missions). 메뉴에는 안 보임
import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { api, type Mission, type Today } from "../api";
import { SPOTS } from "../constants/spots";
import MapPick from "../components/admin/MapPick";
import AdminTokenInput, { adminHeaders } from "../components/admin/AdminToken";

const empty = { spot: "", name: "", emoji: "📍", title: "", description: "", action: "VISIT" };
const START = { x: 70, z: 60 };
const input = "w-full rounded-lg border px-3 py-2";

export default function AdminMissionPage() {
  const [form, setForm] = useState(empty);
  const [list, setList] = useState<Mission[]>([]);
  const [saving, setSaving] = useState(false);
  const [focus, setFocus] = useState(START);
  const [at, setAt] = useState(START);
  const [editing, setEditing] = useState<string | null>(null); // 고치는 중인 미션 id
  const load = () => api<Today>("missions").then((t) => setList(t.items)).catch(() => toast.error("미션을 불러오지 못했어요."));
  useEffect(() => { load(); }, []);

  const set = (k: keyof typeof empty) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });
  const pick = (id: string) => {
    const s = SPOTS[id];
    setForm({ ...form, spot: id, ...(s && { name: s.name }) });
    if (s) setFocus({ x: s.x, z: s.z });
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api(editing ? `missions/${editing}` : "missions", {
        method: editing ? "PUT" : "POST", headers: adminHeaders(),
        body: JSON.stringify({ ...form, x: Math.round(at.x), z: Math.round(at.z) }),
      });
      toast.success(editing ? "미션을 고쳤어요." : "미션을 추가했어요.");
      setForm(empty);
      setEditing(null);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "추가하지 못했어요.");
    } finally {
      setSaving(false);
    }
  };

  const edit = (m: Mission & { name?: string }) => {
    setEditing(m.id);
    setForm({ spot: m.spot, name: m.name ?? "", emoji: m.emoji, title: m.title, description: m.description, action: m.action });
    setFocus({ x: m.x, z: m.z });
    scrollTo({ top: 0, behavior: "smooth" });
  };
  const remove = async (m: Mission) => {
    if (!confirm(`"${m.title}" 미션을 지울까요?`)) return;
    try {
      await api(`missions/${m.id}`, { method: "DELETE", headers: adminHeaders() });
      toast.success("미션을 지웠어요.");
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "지우지 못했어요.");
    }
  };

  return (
    <main className="mx-auto max-w-lg space-y-6 p-6">
      <h1 className="text-2xl font-bold">미션 관리 (데모용)</h1>
      <Link className="text-sm underline" to="/admin/posts">게시글 쓰기</Link>
      <AdminTokenInput />
      <form onSubmit={submit} className="space-y-3">
        <label className="block">장소
          <select className={input} value={form.spot} onChange={(e) => pick(e.target.value)}>
            <option value="">직접 입력</option>
            {Object.entries(SPOTS).map(([id, s]) => <option key={id} value={id}>{s.name} ({id})</option>)}
          </select>
        </label>
        <label className="block">장소 이름<input className={input} required value={form.name} onChange={set("name")} /></label>
        <MapPick focus={focus} onChange={setAt} label={`지도를 움직여 위치를 맞춰 주세요 (${Math.round(at.x)}, ${Math.round(at.z)})`} />
        <label className="block">이모지<input className={input} value={form.emoji} onChange={set("emoji")} /></label>
        <label className="block">미션 제목<input className={input} required maxLength={100} value={form.title} onChange={set("title")} /></label>
        <label className="block">설명<textarea className={input} maxLength={255} value={form.description} onChange={set("description")} /></label>
        <label className="block">수행 동작
          <select className={input} value={form.action} onChange={set("action")}>
            <option value="VISIT">방문</option>
            <option value="PHOTO">사진</option>
            <option value="GREET">인사</option>
          </select>
        </label>
        <button disabled={saving} className="w-full rounded-full bg-green-600 py-3 font-bold text-white disabled:opacity-50">
          {saving ? "저장 중…" : editing ? `${editing} 미션 고치기` : "미션 추가"}
        </button>
        {editing && (
          <button type="button" className="w-full rounded-full border py-2" onClick={() => { setEditing(null); setForm(empty); }}>고치기 취소</button>
        )}
      </form>
      <section>
        <h2 className="mb-2 font-bold">지금 미션 {list.length}개</h2>
        <ul className="space-y-1 text-sm">
          {list.map((m) => (
            <li key={m.id} className="flex items-center gap-2">
              <span className="flex-1">{m.emoji} <b>{m.id}</b> {m.title} · ({m.x}, {m.z}) {m.action}</span>
              <button type="button" className="underline" onClick={() => edit(m)}>수정</button>
              <button type="button" className="text-red-600 underline" onClick={() => remove(m)}>삭제</button>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
