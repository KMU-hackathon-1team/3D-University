import { ChevronRight, Plus } from "lucide-react";
import chaprang from "../../assets/images/chaprang.png";

const questions = [
  {
    id: 1,
    title: "친구 4명이서 갈 만한 곳 있어요?",
    content: "국민대학교 근처면 좋겠어요. 카페 추천할 만한 곳 있나요?",
    author: "새내기 26",
    time: "10분 전",
    replyCount: 3,
  },
  {
    id: 2,
    title: "정릉천 산책 데이트 장소로 좋나요?",
    content: "남자친구랑 데이트하려고 하는데 정릉 쪽에 추천 좀...",
    author: "새내기 26",
    time: "10분 전",
    replyCount: 3,
  },
];

export default function QuestionBoard() {
  return (
    <section className="mt-5 flex flex-1 flex-col gap-3">
      <button
        type="button"
        disabled
        className="flex min-h-[68px] w-full shrink-0 items-center gap-3 rounded-[20px] bg-[#E5F4DB] px-4 py-3 text-left"
      >
        <img
          src={chaprang}
          alt=""
          className="h-11 w-11 shrink-0 object-contain"
        />

        <div className="min-w-0 flex-1">
          <h2 className="font-noto text-[14px] font-bold">
            찹랑이에게 바로 물어보기
          </h2>

          <p className="mt-0.5 text-[11px] text-[#81A36F]">
            선배 팁을 근거로 답해줘요 · AI
          </p>
        </div>

        <ChevronRight
          size={18}
          className="shrink-0 text-[#568849]"
          aria-hidden="true"
        />
      </button>

      <div className="flex flex-col gap-2">
        {questions.map((question) => (
          <article
            key={question.id}
            className="flex min-h-[96px] flex-col rounded-[20px] bg-white px-4 py-3"
          >
            <h2 className="font-noto text-sm font-bold leading-snug">
              <span className="mr-1 text-[#54C978]">Q.</span>
              {question.title}
            </h2>

            <p className="mt-1 truncate text-[11px] text-[#948B84]">
              {question.content}
            </p>

            <div className="mt-auto flex items-center justify-between pt-3 text-[10px]">
              <span className="text-[#A19891]">
                {question.author} · {question.time}
              </span>

              <span className="shrink-0 font-medium text-[#81A36F]">
                답변 {question.replyCount}
              </span>
            </div>
          </article>
        ))}
      </div>

      <div className="mt-auto flex justify-end pt-6">
        <button
          type="button"
          disabled
          className="flex h-11 items-center gap-1.5 rounded-full bg-[#202020] px-4 font-jua text-sm text-white"
        >
          <Plus size={16} strokeWidth={2} aria-hidden="true" />
          글쓰기
        </button>
      </div>
    </section>
  );
}
