import { NavLink } from "react-router-dom";
import { Map, MessageSquare, UserRound } from "lucide-react";

const menus = [
  { path: "/", label: "지도", Icon: Map },
  { path: "/board", label: "게시판", Icon: MessageSquare },
  { path: "/mypage", label: "내 정보", Icon: UserRound },
];

export default function BottomNav() {
  return (
    <nav
      aria-label="하단 메뉴"
      className="shrink-0 rounded-t-[24px] bg-white px-4 pt-2 pb-[max(12px,env(safe-area-inset-bottom))] font-noto"
    >
      <ul className="grid grid-cols-3">
        {menus.map(({ path, label, Icon }) => (
          <li key={path}>
            <NavLink
              to={path}
              end={path === "/"}
              className={({ isActive }) =>
                `mx-auto flex h-[62px] w-[76px] cursor-pointer touch-manipulation flex-col items-center justify-center gap-1 rounded-[22px] transition-colors active:scale-95 motion-reduce:transform-none focus-visible:outline-2 ${
                  isActive ? "bg-[#ECFDF1] text-[#267C48]" : "text-[#8B7F78]"
                }`
              }
            >
              <Icon size={22} strokeWidth={1.8} aria-hidden="true" />
              <span className="text-[12px] font-medium">{label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
