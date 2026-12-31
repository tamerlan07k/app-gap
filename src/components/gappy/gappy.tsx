import { type GappyConfig, gappyColor } from "~/lib/gappy";

// <Gappy> — the parametric mascot, drawn entirely in SVG so it stays crisp from
// the 28px nav badge up to the large customizer preview, themes by swapping
// fills, and needs no image pipeline (same technique as AppGapLogo). Pure and
// hook-free, so it renders in server components (the navbar) directly.

// Shared, body-independent accessory palette.
const BEAK = "#F6A623";
const BEAK_DARK = "#E08A0C";
const PUPIL = "#22303F";

function Hat({ id }: { id: GappyConfig["hat"] }) {
  switch (id) {
    case "graduation":
      return (
        <g>
          {/* cap base */}
          <path d="M34 19 Q50 13 66 19 Q50 25 34 19 Z" fill="#2C3744" />
          {/* mortarboard */}
          <path d="M50 6 L75 16 L50 26 L25 16 Z" fill="#1F2733" />
          <circle cx="50" cy="16" r="2.4" fill={BEAK} />
          {/* tassel */}
          <path
            d="M50 16 L68 13 L68 27"
            stroke={BEAK}
            strokeWidth="1.6"
            fill="none"
            strokeLinecap="round"
          />
          <circle cx="68" cy="29" r="3" fill={BEAK} />
        </g>
      );
    case "beanie":
      return (
        <g>
          <path d="M28 23 Q50 -1 72 23 Z" fill="#3A4A63" />
          <rect x="26" y="20" width="48" height="8" rx="4" fill="#2A3A52" />
          <circle cx="50" cy="3" r="4" fill="#F4F6F8" />
        </g>
      );
    case "party":
      return (
        <g>
          <path d="M50 1 L63 25 L37 25 Z" fill="#8A6BE0" />
          <path d="M44 25 L48 13 L52 25 Z" fill="#F5B700" />
          <path d="M53 25 L56 17 L59 25 Z" fill="#EC6A94" />
          <circle cx="50" cy="2" r="3.4" fill="#EC6A94" />
        </g>
      );
    case "crown":
      return (
        <g>
          <path
            d="M33 25 L33 11 L42 18 L50 7 L58 18 L67 11 L67 25 Z"
            fill="#F5B700"
            stroke="#D89400"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <circle cx="50" cy="20" r="2.2" fill="#E8503A" />
          <circle cx="40" cy="21" r="1.6" fill="#4C8DF6" />
          <circle cx="60" cy="21" r="1.6" fill="#4C8DF6" />
        </g>
      );
    case "wizard":
      return (
        <g>
          <path d="M50 -4 L66 26 L34 26 Z" fill="#4C3A8F" />
          <ellipse cx="50" cy="26" rx="20" ry="4" fill="#3B2D73" />
          <path
            d="M53 6 l1.4 3 3 1.4 -3 1.4 -1.4 3 -1.4 -3 -3 -1.4 3 -1.4 Z"
            fill="#F5B700"
          />
          <circle cx="46" cy="18" r="1.4" fill="#F5B700" />
          <circle cx="56" cy="20" r="1.1" fill="#F5B700" />
        </g>
      );
    case "headphones":
      return (
        <g>
          <path
            d="M25 44 Q25 12 50 12 Q75 12 75 44"
            stroke="#2C3744"
            strokeWidth="5"
            fill="none"
            strokeLinecap="round"
          />
          <rect x="19" y="38" width="12" height="18" rx="5" fill="#2C3744" />
          <rect x="69" y="38" width="12" height="18" rx="5" fill="#2C3744" />
          <rect x="22" y="42" width="6" height="10" rx="3" fill="#2BA3B8" />
          <rect x="72" y="42" width="6" height="10" rx="3" fill="#2BA3B8" />
        </g>
      );
    default:
      return null;
  }
}

function Glasses({ id }: { id: GappyConfig["glasses"] }) {
  if (id === "none") return null;
  const frame = "#2C3744";
  if (id === "round") {
    return (
      <g fill="none" stroke={frame} strokeWidth="2.4">
        <circle cx="39" cy="47" r="9" fill="#FFFFFF" fillOpacity="0.18" />
        <circle cx="61" cy="47" r="9" fill="#FFFFFF" fillOpacity="0.18" />
        <path d="M48 46 Q50 44 52 46" />
      </g>
    );
  }
  if (id === "square") {
    return (
      <g fill="none" stroke={frame} strokeWidth="2.4" strokeLinejoin="round">
        <rect
          x="29"
          y="40"
          width="18"
          height="14"
          rx="3"
          fill="#FFFFFF"
          fillOpacity="0.18"
        />
        <rect
          x="53"
          y="40"
          width="18"
          height="14"
          rx="3"
          fill="#FFFFFF"
          fillOpacity="0.18"
        />
        <path d="M47 45 H53" />
      </g>
    );
  }
  // sunglasses
  return (
    <g stroke={frame} strokeWidth="2.2" strokeLinejoin="round">
      <path d="M28 41 H48 Q46 54 38 54 Q29 54 28 44 Z" fill={frame} />
      <path d="M72 41 H52 Q54 54 62 54 Q71 54 72 44 Z" fill={frame} />
      <path d="M48 43 Q50 41 52 43" fill="none" />
    </g>
  );
}

function Shirt({ id }: { id: GappyConfig["shirt"] }) {
  if (id === "none") return null;
  // Lower-body garment. Drawn over the belly but under glasses/hat.
  const bodyPath = "M26 73 C38 67 62 67 74 73 L77 90 C62 96 38 96 23 90 Z";
  if (id === "tee") {
    return (
      <g>
        <path d="M26 73 L18 80 L24 85 L30 78 Z" fill="#1B2F4E" />
        <path d="M74 73 L82 80 L76 85 L70 78 Z" fill="#1B2F4E" />
        <path d={bodyPath} fill="#223A5E" />
        <path
          d="M44 70 L50 76 L56 70"
          fill="none"
          stroke="#16263F"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </g>
    );
  }
  if (id === "hoodie") {
    return (
      <g>
        <path d="M26 73 L18 81 L24 86 L30 79 Z" fill="#415463" />
        <path d="M74 73 L82 81 L76 86 L70 79 Z" fill="#415463" />
        <path d={bodyPath} fill="#4F6475" />
        {/* hood */}
        <path
          d="M38 70 Q50 82 62 70 Q58 66 50 66 Q42 66 38 70 Z"
          fill="#415463"
        />
        {/* drawstrings */}
        <path
          d="M47 74 V84"
          stroke="#E7ECF1"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M53 74 V84"
          stroke="#E7ECF1"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </g>
    );
  }
  // stripe
  return (
    <g>
      <path d="M26 73 L18 80 L24 85 L30 78 Z" fill="#223A5E" />
      <path d="M74 73 L82 80 L76 85 L70 78 Z" fill="#223A5E" />
      <path d={bodyPath} fill="#EEF2F6" />
      <path
        d="M26 79 C40 75 60 75 75 79"
        fill="none"
        stroke="#223A5E"
        strokeWidth="3"
      />
      <path
        d="M25 85 C40 82 60 82 76 85"
        fill="none"
        stroke="#E8503A"
        strokeWidth="3"
      />
    </g>
  );
}

export function Gappy({
  config,
  className,
  title = "Gappy",
  blink = true,
}: {
  config: GappyConfig;
  className?: string;
  title?: string;
  /** Idle auto-blink (pure CSS). On by default; off for small thumbnails. */
  blink?: boolean;
}) {
  const c = gappyColor(config.color);

  return (
    <svg
      viewBox="0 0 100 100"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label={title}
    >
      <title>{title}</title>

      {/* legs + feet (behind body) */}
      <g stroke={BEAK_DARK} strokeWidth="2.6" strokeLinecap="round" fill="none">
        <path d="M43 86 V93 M43 93 L39 97 M43 93 L47 97" />
        <path d="M57 86 V93 M57 93 L53 97 M57 93 L61 97" />
      </g>

      {/* crest tufts (behind head) */}
      <path d="M36 24 Q39 9 46 20 Q50 7 54 20 Q61 9 64 24 Z" fill={c.dark} />

      {/* body */}
      <path
        d="M50 18 C70 18 82 35 82 57 C82 80 68 92 50 92 C32 92 18 80 18 57 C18 35 30 18 50 18 Z"
        fill={c.main}
      />

      {/* wings — the right wing is the one that waves (see .gappy-wing-r) */}
      <path d="M22 54 C14 58 13 72 19 80 C24 76 27 66 28 58 Z" fill={c.dark} />
      <g className="gappy-wing-r">
        <path
          d="M78 54 C86 58 87 72 81 80 C76 76 73 66 72 58 Z"
          fill={c.dark}
        />
      </g>

      {/* pale face + belly patch */}
      <ellipse cx="50" cy="58" rx="23" ry="29" fill={c.light} />

      {/* cheeks */}
      <circle cx="30" cy="57" r="4" fill="#F15D7A" opacity="0.3" />
      <circle cx="70" cy="57" r="4" fill="#F15D7A" opacity="0.3" />

      {/* eyes — wrapped so they can blink together (see .gappy-blink) */}
      <g className={blink ? "gappy-blink" : undefined}>
        <circle cx="39" cy="47" r="9.5" fill="#FFFFFF" />
        <circle cx="61" cy="47" r="9.5" fill="#FFFFFF" />
        <circle cx="40.5" cy="48.5" r="4.6" fill={PUPIL} />
        <circle cx="59.5" cy="48.5" r="4.6" fill={PUPIL} />
        <circle cx="42.2" cy="46.8" r="1.6" fill="#FFFFFF" />
        <circle cx="61.2" cy="46.8" r="1.6" fill="#FFFFFF" />
      </g>

      {/* beak */}
      <path d="M43 53 Q50 50 57 53 Q56 61 50 63 Q44 61 43 53 Z" fill={BEAK} />
      <path
        d="M46 58 Q50 60 54 58"
        stroke={BEAK_DARK}
        strokeWidth="1.2"
        fill="none"
        strokeLinecap="round"
      />

      {/* accessories, front to back of body */}
      <Shirt id={config.shirt} />
      <Glasses id={config.glasses} />
      <Hat id={config.hat} />
    </svg>
  );
}
