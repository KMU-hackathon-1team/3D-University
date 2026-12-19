import PlaceDetailPage from "../pages/PlaceDetailPage";
import { useEffect, useState } from "react";
import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import App from "../App";
import MainLayout from "../layouts/MainLayout";
import OnboardingPage from "../pages/OnboardingPage";
import BoardPage from "../pages/BoardPage";
import MissionPage from "../pages/MissionPage";
import AdminMissionPage from "../pages/AdminMissionPage";
import AdminPostPage from "../pages/AdminPostPage";
import MapPage from "../pages/MapPage";
import PlaceReportPage from "../pages/PlaceReportPage";
import type { OnboardingProfile } from "../types/user";

import { bootstrap, saveProfile } from "../api";
import { toast } from "sonner";

type Initial = Awaited<ReturnType<typeof bootstrap>>;
let initial: Promise<Initial> | undefined;

const KEEP_3D_MS = 3 * 60 * 1000; // 로비로 나가도 3D를 이만큼 메모리에 두고, 지나면 정리

export default function AppRouter() {
  const navigate = useNavigate();
  const onExplore = useLocation().pathname === "/explore";
  const [keep3d, setKeep3d] = useState(onExplore);
  useEffect(() => {
    if (onExplore) return setKeep3d(true);
    const t = setTimeout(() => setKeep3d(false), KEEP_3D_MS);
    return () => clearTimeout(t);
  }, [onExplore]);

  const [state, setState] = useState<Initial>();
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    initial ??= bootstrap();
    initial.then(setState).catch(() => setFailed(true));
  }, []);

  if (failed) return (
    <main className="p-8 text-center">
      <p>캠퍼스 정보를 불러오지 못했어요.</p>
      <button className="mt-4 rounded-full bg-green-200 px-5 py-2" onClick={() => location.reload()}>다시 시도</button>
    </main>
  );
  if (!state) return <p role="status" className="p-8 text-center">캠퍼스를 불러오는 중…</p>;
  const { places, onboarded: isOnboarded } = state;

  const handleStart = async (profile: OnboardingProfile) => {
    if (saving) return;
    setSaving(true);
    try {
      await saveProfile(profile);
      setState({ places, onboarded: true });
      navigate("/", { replace: true });
    } catch {
      toast.error("프로필을 저장하지 못했어요. 다시 시도해 주세요.");
    } finally {
      setSaving(false);
    }
  };
  return (
    <>
    {/* 3D는 라우트 밖에 두어 나갔다 와도 다시 불러오지 않음 */}
    {keep3d && <App places={places} visible={onExplore} />}
    <Routes>
      <Route
        path="/onboarding"
        element={<OnboardingPage onStart={handleStart} />}
      />

      <Route path="/admin/missions" element={<AdminMissionPage />} />
      <Route path="/admin/posts" element={<AdminPostPage />} />
      <Route path="/explore" element={null} />
      <Route path="/places/:id" element={<PlaceDetailPage />} />

      <Route
        path="/places/report"
        element={
          isOnboarded ? (
            <PlaceReportPage />
          ) : (
            <Navigate to="/onboarding" replace />
          )
        }
      />

      <Route
        element={
          isOnboarded ? <MainLayout /> : <Navigate to="/onboarding" replace />
        }
      >
        <Route index element={<MapPage places={places} />} />
        <Route path="/board" element={<BoardPage places={places} />} />
        <Route path="/missions" element={<MissionPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </>
  );
}
