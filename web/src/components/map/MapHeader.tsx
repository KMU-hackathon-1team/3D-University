import { UserRound } from "lucide-react";

type Props = {
  nickname: string;
  avatarSrc?: string;
};

export default function MapHeader({ nickname, avatarSrc }: Props) {
  return (
    <header className="flex items-center">
      <div className="flex h-9 min-w-0 items-center gap-1.5 rounded-full bg-white py-1 pr-4 pl-1.5">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#101010]">
          {avatarSrc ? (
            <img src={avatarSrc} alt="" className="h-5 w-5 object-contain" />
          ) : (
            <UserRound size={16} className="text-white" aria-hidden="true" />
          )}
        </div>

        <span className="max-w-[100px] truncate text-xs font-medium">
          {nickname}
        </span>
      </div>
    </header>
  );
}
