import { useState } from "react";

const KEY = "adminToken";

/** 추가 API 요청 헤더 (서버 환경변수 ADMIN_TOKEN 과 같아야 함) */
export const adminHeaders = () => ({ "Content-Type": "application/json", "X-Admin-Token": localStorage.getItem(KEY) ?? "" });

export default function AdminTokenInput() {
  const [value, setValue] = useState(() => localStorage.getItem(KEY) ?? "");
  return (
    <label className="block text-sm">관리자 토큰 (이 브라우저에 저장)
      <input
        type="password"
        className="w-full rounded-lg border px-3 py-2"
        value={value}
        onChange={(e) => { setValue(e.target.value); localStorage.setItem(KEY, e.target.value); }}
      />
    </label>
  );
}
