// Social media marks, shared by the footer and the contact page. The links
// are in src/lib/business.ts.
// The marks are a solid shape in currentColor with the logo cut out in the
// background colour, so they match the flat brand look.

type IconProps = {
  size: number;
  /** Colour of the cut-out logo, normally the background behind the icon. */
  cutout: string;
};

export function FacebookIcon({ size, cutout }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <rect width="24" height="24" rx="3" fill="currentColor" />
      <path
        d="M16.6 24v-9.3h3.1l.47-3.6H16.6V8.8c0-1.04.29-1.75 1.79-1.75h1.9V3.84a25 25 0 0 0-2.78-.14c-2.75 0-4.63 1.68-4.63 4.76v2.65H9.77v3.6h3.11V24z"
        fill={cutout}
      />
    </svg>
  );
}

// The standard Instagram glyph: an outlined rounded square, the lens and
// the flash dot, all in currentColor. The outline's outer edge fills the
// 24-unit box, so it is the same size as the Facebook square.
export function InstagramIcon({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <rect
        x="1"
        y="1"
        width="22"
        height="22"
        rx="6.25"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
      <circle cx="12" cy="12" r="5" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="17.9" cy="6.1" r="1.45" fill="currentColor" />
    </svg>
  );
}
