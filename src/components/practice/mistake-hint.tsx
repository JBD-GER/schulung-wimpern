import { CircleX } from "lucide-react";
import { useEffect, useRef } from "react";
import { shakeMistake } from "./mistake-motion";
import s from "./practice.module.css";

export function MistakeHint({
  id,
  attempt,
  message,
}: {
  id: string;
  attempt: object;
  message: string;
}) {
  const hint = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = hint.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    if (rect.top < 0 || rect.bottom > window.innerHeight - 8)
      node.scrollIntoView?.({ block: "nearest", behavior: "instant" });
    shakeMistake(node);
  }, [attempt]);

  return (
    <div className={s.feedback} data-correct="false" id={id} ref={hint}>
      <CircleX size={20} aria-hidden />
      <p>
        <strong>Nicht ganz.</strong> {message}
      </p>
    </div>
  );
}
