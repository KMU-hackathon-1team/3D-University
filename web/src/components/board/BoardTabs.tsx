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
      className="relative grid shrink-0 grid-cols-2 rounded-full bg-[#E5E8E4] p-1"
    >
      <div className="pointer-events-none absolute inset-1" aria-hidden="true">
        <span
          className={`block h-full w-1/2 rounded-full bg-white shadow-sm transition-transform duration-200 ease-out motion-reduce:transition-none ${
            selected === "ranking" ? "translate-x-0" : "translate-x-full"
          }`}
        />
      </div>

      {tabs.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          aria-pressed={selected === value}
          onClick={() => onChange(value)}
          className={`relative z-10 h-8 cursor-pointer touch-manipulation rounded-full text-[13px] transition-colors duration-150 focus-visible:outline-2 ${
            selected === value ? "text-[#453731]" : "text-[#948B84]"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
