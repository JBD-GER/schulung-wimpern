import { Maximize2 } from "lucide-react";
import Image from "next/image";
import { cn } from "@/lib/utils";

export function CertificatePreview({ className }: { className?: string }) {
  return (
    <figure className={cn("relative min-w-0 max-w-full", className)}>
      <a
        href="/brand/certificate/muster.webp"
        target="_blank"
        rel="noopener noreferrer"
        className="group block text-center text-sm font-bold text-navy"
      >
        <span className="block border-[5px] border-[#302923] bg-[#fffcf6] p-[5%] shadow-[inset_0_0_0_1px_#b79b6d,0_14px_27px_-9px_#42241152] sm:border-8">
          <Image
            src="/brand/certificate/muster.webp"
            width={1980}
            height={1401}
            alt="Muster des Abschlusszertifikats für professionelle 1:1 Wimpernverlängerung"
            unoptimized
            className="w-full bg-[#fefcf7] ring-1 ring-[#e2dacf]"
          />
        </span>
        <span className="mt-4 inline-flex min-h-11 items-center gap-2 underline decoration-gold underline-offset-4">
          <Maximize2 size={16} aria-hidden />
          Muster vergrößern
          <span className="sr-only"> (öffnet in einem neuen Tab)</span>
        </span>
      </a>
    </figure>
  );
}
