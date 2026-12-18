import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import s from "./academy.module.css";

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
  className,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: string;
  align?: "left" | "center";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "max-w-3xl",
        align === "center" && "mx-auto text-center",
        className,
      )}
    >
      {eyebrow ? (
        <p
          className={cn(
            s.tag,
            "mb-4",
            align === "center" &&
              "justify-center after:h-px after:w-10 after:bg-gold",
          )}
        >
          {eyebrow}
        </p>
      ) : null}
      <h2 className={cn(s.heading, "hyphens-auto")}>{title}</h2>
      {description ? (
        <p className="mt-5 max-w-xl leading-7 text-muted sm:text-[1.06rem] sm:leading-8">
          {description}
        </p>
      ) : null}
    </div>
  );
}
