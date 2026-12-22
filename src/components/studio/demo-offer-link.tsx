import { ArrowRight } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";

export function DemoOfferLink({ demo }: { demo?: "lash" | "mia" }) {
  return (
    <ButtonLink
      href="/weiterbildung#buchen"
      data-funnel-offer={demo}
      onNavigate={() => {
        // A second visit from another demo can have the same URL. In that case
        // Next may leave the viewport at the demo instead of scrolling again.
        if (
          location.pathname === "/weiterbildung" &&
          location.hash === "#buchen"
        ) {
          document.getElementById("buchen")?.scrollIntoView?.();
        }
      }}
    >
      Zum Kurs <ArrowRight size={demo === "mia" ? 17 : 16} aria-hidden />
    </ButtonLink>
  );
}
