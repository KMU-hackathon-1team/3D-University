import { Bell, Star, UserRound } from "lucide-react";

type Props = {
  nickname: string;
  avatarSrc?: string;
  points: number;
};

export default function MapHeader({ nickname, avatarSrc, points }: Props) {
  return (
    <header className="flex items-center justify-between gap-2">
      <div className="flex h-9 min-w-0 items-center gap-1.5 rounded-full bg-white py-1 pr-4 pl-1.5">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#F3F3F1]">
          {avatarSrc ? (
            <img
              src={avatarSrc}
              alt=""
              className="h-full w-full object-contain"
            />
          ) : (
            <UserRound size={18} strokeWidth={1.8} aria-hidden="true" />
          )}
        </div>

        <span className="max-w-[100px] truncate text-xs font-medium">
          {nickname}
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <div className="flex h-9 items-center gap-1.5 rounded-full bg-white px-3">
          <div className="flex h-5 w-5 items-center justify-center rounded-full bg-[#E9FFF2] text-[#568849]">
            <Star size={13} strokeWidth={2} aria-hidden="true" />
          </div>

          <span className="text-sm font-bold tabular-nums">
            {points.toLocaleString("ko-KR")}
          </span>
        </div>

        <button
          type="button"
          aria-label="알림"
          disabled
          className="flex h-9 w-9 items-center justify-center rounded-full bg-white"
        >
          <Bell size={18} strokeWidth={1.8} aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
