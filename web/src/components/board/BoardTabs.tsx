export type BoardTab = "ranking" | "tips";

type Props = {
  selected: BoardTab;
  onChange: (tab: BoardTab) => void;
};

const tabs = [
  { value: "ranking", label: "명소 랭킹" },
  { value: "tips", label: "질문" },
] as const;

export default function BoardTabs({ selected, onChange }: Props) {
  return (
    <div
      role="group"
      aria-label="게시판 메뉴"
      className="grid shrink-0 grid-cols-2 rounded-full bg-[#E5E8E4] p-1"
    >
      {tabs.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          aria-pressed={selected === value}
          onClick={() => onChange(value)}
          className={`h-8 cursor-pointer touch-manipulation rounded-full text-[13px] transition-colors focus-visible:outline-2 ${
            selected === value
              ? "bg-white text-[#453731] shadow-sm"
              : "text-[#948B84]"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
