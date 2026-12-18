import { notFound } from "next/navigation";
import { Logo } from "@/components/ui/logo";
import { PracticeReview } from "@/components/practice/practice-review";
import { LESSONS } from "@/data/course";
import { getPractice, practiceCount } from "@/data/practice";

export const metadata = {
  title: "Aufgaben testen",
  robots: { index: false, follow: false },
};

export default async function ExercisePreview({
  searchParams,
}: {
  searchParams: Promise<{ aufgabe?: string | string[] }>;
}) {
  // No course contents or answer previews in production, including preview builds.
  if (process.env.NODE_ENV !== "development") notFound();
  const { aufgabe } = await searchParams;
  // The final entry opens Mia's sample case after the course exercises.
  const initialIndex =
    typeof aufgabe === "string" &&
    /^[1-9]\d*$/.test(aufgabe) &&
    Number(aufgabe) <= practiceCount + 1
      ? Number(aufgabe) - 1
      : undefined;
  return (
    <main className="mx-auto max-w-[1160px] px-3 py-6 sm:px-7">
      <div className="flex items-center justify-between gap-3 border-b border-line pb-5">
        <Logo />
        <span className="text-right text-xs font-bold text-muted">
          Lokale Vorschau
        </span>
      </div>
      <PracticeReview
        initialIndex={initialIndex}
        key={initialIndex}
        lessons={LESSONS.map(({ position }) => getPractice(position))}
      />
    </main>
  );
}
