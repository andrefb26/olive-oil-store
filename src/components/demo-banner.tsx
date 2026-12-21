import { T } from "@/components/lang-provider";
import { DEMO_MODE } from "@/lib/demo";

/** Small fixed badge, shown only when NEXT_PUBLIC_DEMO_MODE="true". */
export function DemoBanner() {
  if (!DEMO_MODE) return null;
  return (
    <div
      role="note"
      style={{
        position: "fixed",
        left: 12,
        bottom: 12,
        zIndex: 2147483000,
        maxWidth: "min(92vw, 22rem)",
        padding: "0.45rem 0.8rem",
        borderRadius: 999,
        background: "#2f3a1c",
        color: "#fff",
        fontSize: 13,
        lineHeight: 1.35,
        boxShadow: "0 2px 10px rgba(0,0,0,.25)",
        pointerEvents: "none",
      }}
    >
      <T
        pt="Demonstração: dados fictícios, sem pagamentos reais."
        en="Demo: fictional data, no real payments."
      />
    </div>
  );
}
