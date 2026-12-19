import { Outlet } from "react-router-dom";
import BottomNav from "../components/common/BottomNav";

export default function MainLayout() {
  return (
    <div className="mx-auto flex h-dvh w-full max-w-[480px] flex-col overflow-hidden bg-[#F3F3F1] font-noto">
      <main className="relative min-h-0 flex-1 overflow-y-auto">
        <Outlet />
      </main>

      <BottomNav />
    </div>
  );
}
