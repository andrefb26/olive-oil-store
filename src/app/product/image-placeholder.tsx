import { ImageIcon, Paintbrush } from "lucide-react";
import { T } from "@/components/lang-provider";

type Props = {
  pt: string;
  en: string;
  illustration?: boolean;
  className?: string;
};

export function ImagePlaceholder({
  pt,
  en,
  illustration = false,
  className = "",
}: Props) {
  const Icon = illustration ? Paintbrush : ImageIcon;
  return (
    <div
      className={`oil-placeholder ${illustration ? "oil-placeholder-art" : ""} ${className}`}
    >
      <Icon size={28} strokeWidth={1} aria-hidden="true" />
      <span className="oil-placeholder-type">
        <T
          pt={illustration ? "Ilustração a criar" : "Fotografia a adicionar"}
          en={illustration ? "Illustration to create" : "Photograph to add"}
        />
      </span>
      <p>
        <T pt={pt} en={en} />
      </p>
    </div>
  );
}
