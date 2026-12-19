import { useState } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import App from "../App";
import MainLayout from "../layouts/MainLayout";
import OnboardingPage from "../pages/OnboardingPage";
import BoardPage from "../pages/BoardPage";
import MapPage from "../pages/MapPage";
import PlaceReportPage from "../pages/PlaceReportPage";
import type { OnboardingProfile } from "../types/user";

export default function AppRouter() {
  const navigate = useNavigate();

  const [isOnboarded, setIsOnboarded] = useState(() =>
    Boolean(localStorage.getItem("onboardingProfile")),
  );

  const handleStart = (profile: OnboardingProfile) => {
    localStorage.setItem("onboardingProfile", JSON.stringify(profile));
    setIsOnboarded(true);
    navigate("/", { replace: true });
  };

  return (
    <Routes>
      <Route
        path="/onboarding"
        element={<OnboardingPage onStart={handleStart} />}
      />

      <Route path="/explore" element={<App />} />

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
        <Route index element={<MapPage />} />
        <Route path="/board" element={<BoardPage />} />
        <Route
          path="/mypage"
          element={<div className="p-6 font-jua text-xl">내 정보</div>}
        />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
