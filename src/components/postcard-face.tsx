import type { CSSProperties, ReactNode } from "react";
import Image from "next/image";

/**
 * Photo area, stamp, postmark and caption bar shared by every postcard.
 * Without a photo, the card shows a placeholder with its label.
 * Without a year, the card has no stamp or postmark.
 */
export function PostcardFace({
  year,
  label,
  imgStyle,
  photo,
  caption,
  photoSizes,
}: {
  year?: string;
  label: ReactNode;
  imgStyle?: CSSProperties;
  photo?: { src: string; alt: string };
  /** Short text on the bottom strip. */
  caption?: ReactNode;
  /**
   * The next/image sizes value for the photo. Each page sets it, because the
   * postcard width depends on the page layout.
   */
  photoSizes: string;
}) {
  return (
    <>
      <div className="postcard-img" style={imgStyle}>
        {photo && (
          <Image
            src={photo.src}
            alt={photo.alt}
            fill
            sizes={photoSizes}
            // The card drag must not start the browser's own image drag.
            draggable={false}
            // Crop to the frame; never stretch the photo.
            style={{ objectFit: "cover" }}
            className="postcard-photo"
          />
        )}
        {year && (
          // Decorative stamp and postmark. Their text would be read as noise.
          <div className="postcard-stamp-area" aria-hidden="true">
            <svg className="postcard-stamp" viewBox="0 0 44 52" fill="none">
              <rect
                x="2"
                y="2"
                width="40"
                height="48"
                rx="1"
                stroke="currentColor"
                strokeWidth="1"
                strokeDasharray="3 2"
              />
              <text
                x="22"
                y="28"
                textAnchor="middle"
                fontSize="11"
                fontFamily="Georgia, serif"
                fill="currentColor"
              >
                {year.slice(-2)}
              </text>
              <text
                x="22"
                y="42"
                textAnchor="middle"
                fontSize="5"
                fontFamily="sans-serif"
                letterSpacing="0.8"
                fill="currentColor"
              >
                PORTUGAL
              </text>
            </svg>
            <svg className="postcard-postmark" viewBox="0 0 60 60" fill="none">
              <circle
                cx="30"
                cy="30"
                r="24"
                stroke="currentColor"
                strokeWidth="0.8"
              />
              <circle
                cx="30"
                cy="30"
                r="18"
                stroke="currentColor"
                strokeWidth="0.5"
              />
              <line
                x1="6"
                y1="30"
                x2="54"
                y2="30"
                stroke="currentColor"
                strokeWidth="0.5"
              />
              <line
                x1="6"
                y1="26"
                x2="54"
                y2="26"
                stroke="currentColor"
                strokeWidth="0.3"
              />
              <line
                x1="6"
                y1="34"
                x2="54"
                y2="34"
                stroke="currentColor"
                strokeWidth="0.3"
              />
              <text
                x="30"
                y="24"
                textAnchor="middle"
                fontSize="5.5"
                fontFamily="sans-serif"
                letterSpacing="0.5"
                fill="currentColor"
              >
                COSSOURADO
              </text>
              <text
                x="30"
                y="38"
                textAnchor="middle"
                fontSize="5"
                fontFamily="sans-serif"
                fill="currentColor"
              >
                {year}
              </text>
            </svg>
          </div>
        )}
        {!photo && (
          <div className="postcard-placeholder">
            <svg
              width="32"
              height="32"
              viewBox="0 0 32 32"
              fill="none"
              aria-hidden="true"
            >
              <rect
                x="3"
                y="6"
                width="26"
                height="20"
                rx="1"
                stroke="currentColor"
                strokeWidth="0.8"
              />
              <circle
                cx="11"
                cy="14"
                r="3"
                stroke="currentColor"
                strokeWidth="0.8"
              />
              <path
                d="M3 22L11 16L18 22L26 14L29 18V26H3Z"
                stroke="currentColor"
                strokeWidth="0.8"
                fill="none"
              />
            </svg>
            <span>{label}</span>
          </div>
        )}
      </div>
      <div className="postcard-bar">
        {caption && <span className="postcard-bar-caption">{caption}</span>}
      </div>
    </>
  );
}
