import { useState } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import App from "../App";
import MainLayout from "../layouts/MainLayout";
import OnboardingPage from "../pages/OnboardingPage";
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

      {/* 3D 자유 탐색 전체 화면: 웹 UI 경로(/, /board, /mypage …)와 겹치지 않게 따로 둔다 */}
      <Route path="/explore" element={<App />} />

      <Route
        element={
          isOnboarded ? <MainLayout /> : <Navigate to="/onboarding" replace />
        }
      >
        <Route
          index
          element={
            <div className="relative h-full">
              <App />
            </div>
          }
        />
        <Route
          path="/board"
          element={<div className="p-6 font-jua text-xl">게시판</div>}
        />
        <Route
          path="/mypage"
          element={<div className="p-6 font-jua text-xl">내 정보</div>}
        />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
