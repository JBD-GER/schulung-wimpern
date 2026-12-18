import { Plus } from "lucide-react";

export type FaqItem = {
  question: string;
  answer: string;
};

export function FaqList({ items }: { items: readonly FaqItem[] }) {
  return (
    <div className="grid gap-x-12 lg:grid-cols-2 lg:items-start">
      {items.map((item) => (
        <details
          key={item.question}
          className="group border-b border-[#d7cdc0] open:border-gold"
        >
          <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-5 py-5 font-semibold text-navy marker:content-none [&::-webkit-details-marker]:hidden">
            <span>{item.question}</span>
            <span
              className="grid size-8 shrink-0 place-items-center rounded-full bg-white text-[#82572a] transition-transform group-open:rotate-45"
              aria-hidden="true"
            >
              <Plus className="size-4" strokeWidth={2} />
            </span>
          </summary>
          <div className="pb-5 text-sm leading-7 text-muted sm:text-base">
            <p>{item.answer}</p>
          </div>
        </details>
      ))}
    </div>
  );
}
