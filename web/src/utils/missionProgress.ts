// 오늘 깬 미션 id (로그인이 없어 이 기기에만, 날짜가 바뀌면 처음부터)
const KEY = "missionsDone";
const today = () => new Date().toLocaleDateString("sv"); // YYYY-MM-DD (로컬 날짜)

export function doneMissions(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return v?.date === today() && Array.isArray(v.ids) ? v.ids : [];
  } catch {
    return [];
  }
}

export function completeMission(id: string) {
  const ids = [...new Set([...doneMissions(), id])];
  localStorage.setItem(KEY, JSON.stringify({ date: today(), ids }));
  return ids;
}
