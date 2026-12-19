import { useState } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import App from "../App";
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
      <Route
        path="/"
        element={isOnboarded ? <App /> : <Navigate to="/onboarding" replace />}
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
