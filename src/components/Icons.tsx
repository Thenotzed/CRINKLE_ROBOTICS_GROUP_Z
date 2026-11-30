import React from "react";

export function SceneSprites() {
  return (
    <svg
      width="0"
      height="0"
      style={{ position: "absolute", pointerEvents: "none" }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="spk" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5e5ce6" />
          <stop offset="1" stopColor="#0a84ff" />
        </linearGradient>
      </defs>
      <symbol id="sc-market" viewBox="0 0 120 90">
        <rect width="120" height="90" fill="#ffe0a3" />
        <rect y="64" width="120" height="26" fill="#c7a074" />
        <path d="M12 28h96l-7 13H19z" fill="#e0533f" />
        <path
          d="M27 28h11l-2 13H24zM51 28h11l-1 13H50zM75 28h11l2 13H76z"
          fill="#fff6e8"
        />
        <rect x="21" y="41" width="78" height="4" fill="#82552a" />
        <rect x="23" y="45" width="4" height="25" fill="#82552a" />
        <rect x="93" y="45" width="4" height="25" fill="#82552a" />
        <rect x="25" y="57" width="70" height="8" fill="#a8743f" />
        <circle cx="34" cy="55" r="5" fill="#4b9637" />
        <circle cx="46" cy="55" r="5" fill="#ec8c28" />
        <circle cx="58" cy="55" r="5" fill="#4b9637" />
        <circle cx="70" cy="55" r="5" fill="#c8302b" />
        <circle cx="83" cy="55" r="5" fill="#ec8c28" />
      </symbol>
      <symbol id="sc-clinic" viewBox="0 0 120 90">
        <rect width="120" height="90" fill="#cfe6f2" />
        <rect y="68" width="120" height="22" fill="#b9c7a4" />
        <rect x="26" y="30" width="68" height="40" fill="#fbfbf7" />
        <path d="M20 32 60 14 100 32z" fill="#3d7d8c" />
        <rect x="52" y="50" width="16" height="20" fill="#3d7d8c" />
        <rect x="32" y="40" width="12" height="10" fill="#9fcbdc" />
        <rect x="76" y="40" width="12" height="10" fill="#9fcbdc" />
        <path
          d="M57 34h6v5h5v6h-5v5h-6v-5h-5v-6h5z"
          fill="#e0453a"
        />
      </symbol>
      <symbol id="sc-church" viewBox="0 0 120 90">
        <rect width="120" height="90" fill="#f8d4a6" />
        <circle cx="96" cy="22" r="9" fill="#ffe9b8" />
        <rect y="70" width="120" height="20" fill="#b99b72" />
        <rect x="36" y="34" width="48" height="38" fill="#efe1c9" />
        <path d="M32 36 60 20 88 36z" fill="#a4533a" />
        <rect x="52" y="8" width="16" height="22" fill="#efe1c9" />
        <path
          d="M58 2h4v4h4v4h-4v4h-4v-4h-4v-4h4z"
          fill="#6b4a2b"
        />
        <path d="M52 72V56a8 8 0 0 1 16 0v16z" fill="#6b4a2b" />
        <circle cx="60" cy="44" r="4" fill="#a4533a" />
      </symbol>
      <symbol id="sc-homenight" viewBox="0 0 120 90">
        <rect width="120" height="90" fill="#1f2947" />
        <circle cx="92" cy="20" r="8" fill="#f2e2a8" />
        <circle cx="20" cy="16" r="1.3" fill="#fff" />
        <circle cx="44" cy="10" r="1.1" fill="#fff" />
        <circle cx="68" cy="24" r="1" fill="#fff" />
        <rect y="68" width="120" height="22" fill="#26331f" />
        <rect x="34" y="40" width="52" height="30" fill="#b89366" />
        <path d="M28 42 60 20 92 42z" fill="#6e3424" />
        <rect x="42" y="48" width="14" height="11" fill="#ffd36b" />
        <rect x="64" y="52" width="12" height="18" fill="#4a2f1f" />
      </symbol>
      <symbol id="sc-garden" viewBox="0 0 120 90">
        <rect width="120" height="90" fill="#d7ecf8" />
        <circle cx="98" cy="18" r="9" fill="#fff1b8" />
        <rect y="62" width="120" height="28" fill="#8fbf6a" />
        <rect x="18" y="34" width="40" height="30" fill="#e9d6b4" />
        <path d="M14 36 38 20 62 36z" fill="#b5553a" />
        <rect x="32" y="46" width="10" height="18" fill="#7a5a3a" />
        <g fill="#3f8f3a">
          <circle cx="76" cy="56" r="9" />
          <circle cx="92" cy="58" r="7" />
          <circle cx="106" cy="55" r="8" />
        </g>
        <g fill="#ef6f8a">
          <circle cx="74" cy="52" r="2.5" />
          <circle cx="94" cy="55" r="2.5" />
          <circle cx="104" cy="51" r="2.5" />
        </g>
        <rect x="66" y="64" width="46" height="6" fill="#a8743f" />
      </symbol>
      <symbol id="sc-campus" viewBox="0 0 120 90">
        <rect width="120" height="90" fill="#cfe5f6" />
        <rect y="70" width="120" height="20" fill="#9cbf86" />
        <rect x="22" y="34" width="70" height="38" fill="#ece1cb" />
        <path d="M18 36 57 18 96 36z" fill="#b5462f" />
        <g fill="#d6c7aa">
          <rect x="28" y="40" width="6" height="30" />
          <rect x="42" y="40" width="6" height="30" />
          <rect x="66" y="40" width="6" height="30" />
          <rect x="80" y="40" width="6" height="30" />
        </g>
        <rect x="52" y="52" width="10" height="20" fill="#7a5a3a" />
        <rect x="101" y="52" width="4" height="20" fill="#6b4a2b" />
        <circle cx="103" cy="46" r="12" fill="#4f9a3a" />
      </symbol>
      <symbol id="sc-library" viewBox="0 0 120 90">
        <rect width="120" height="90" fill="#efe6d6" />
        <rect x="10" y="12" width="100" height="66" fill="#8a5a34" />
        <g>
          <rect x="16" y="18" width="88" height="16" fill="#6e4426" />
          <rect x="16" y="40" width="88" height="16" fill="#6e4426" />
          <rect x="16" y="62" width="88" height="12" fill="#6e4426" />
        </g>
        <g fill="#d9534f">
          <rect x="18" y="20" width="6" height="14" />
          <rect x="50" y="42" width="7" height="14" />
          <rect x="80" y="62" width="6" height="12" />
        </g>
        <g fill="#4a90c2">
          <rect x="26" y="22" width="5" height="12" />
          <rect x="60" y="20" width="6" height="14" />
          <rect x="88" y="42" width="6" height="14" />
        </g>
        <g fill="#e7c25a">
          <rect x="40" y="20" width="6" height="14" />
          <rect x="30" y="44" width="6" height="12" />
          <rect x="66" y="62" width="7" height="12" />
        </g>
      </symbol>
      <symbol id="sc-dormnight" viewBox="0 0 120 90">
        <rect width="120" height="90" fill="#182039" />
        <circle cx="18" cy="14" r="1.2" fill="#fff" />
        <circle cx="104" cy="12" r="1.2" fill="#fff" />
        <rect x="30" y="14" width="60" height="76" fill="#454b63" />
        <g fill="#2a3048">
          <rect x="38" y="22" width="10" height="8" />
          <rect x="55" y="22" width="10" height="8" />
          <rect x="72" y="22" width="10" height="8" />
          <rect x="38" y="38" width="10" height="8" />
          <rect x="72" y="38" width="10" height="8" />
          <rect x="38" y="54" width="10" height="8" />
          <rect x="55" y="54" width="10" height="8" />
          <rect x="72" y="70" width="10" height="8" />
        </g>
        <g fill="#ffd36b">
          <rect x="55" y="38" width="10" height="8" />
          <rect x="72" y="54" width="10" height="8" />
          <rect x="38" y="70" width="10" height="8" />
        </g>
      </symbol>
      <symbol id="sc-office" viewBox="0 0 120 90">
        <rect width="120" height="90" fill="#d4e8f7" />
        <rect x="14" y="30" width="26" height="60" fill="#8ea3b5" />
        <rect x="46" y="10" width="30" height="80" fill="#5f7a90" />
        <rect x="82" y="38" width="24" height="52" fill="#a6b8c7" />
        <g fill="#c9dbe8" opacity=".8">
          <rect x="51" y="18" width="20" height="3" />
          <rect x="51" y="28" width="20" height="3" />
          <rect x="51" y="38" width="20" height="3" />
          <rect x="51" y="48" width="20" height="3" />
          <rect x="51" y="58" width="20" height="3" />
          <rect x="18" y="38" width="18" height="3" />
          <rect x="18" y="48" width="18" height="3" />
          <rect x="86" y="46" width="16" height="3" />
          <rect x="86" y="56" width="16" height="3" />
        </g>
      </symbol>
      <symbol id="sc-condo" viewBox="0 0 120 90">
        <rect width="120" height="90" fill="#f1e3d0" />
        <rect x="0" y="60" width="120" height="30" fill="#c9b49a" />
        <rect x="14" y="38" width="60" height="26" rx="6" fill="#5c7b8a" />
        <rect x="18" y="30" width="52" height="14" rx="5" fill="#6f8f9e" />
        <rect
          x="82"
          y="16"
          width="26"
          height="34"
          fill="#bcdff2"
          stroke="#8a6a4a"
          strokeWidth="3"
        />
        <rect x="86" y="54" width="18" height="8" fill="#4f9a3a" />
        <rect x="90" y="46" width="10" height="9" fill="#a8743f" />
      </symbol>
      <symbol id="sc-skyline" viewBox="0 0 120 90">
        <rect width="120" height="90" fill="#f3b468" />
        <circle cx="28" cy="30" r="11" fill="#ffe08a" />
        <rect y="72" width="120" height="18" fill="#dca15a" />
        <path d="M60 4 64 72H56z" fill="#6b4a2b" />
        <rect x="40" y="46" width="10" height="26" fill="#8a6440" />
        <rect x="72" y="40" width="12" height="32" fill="#8a6440" />
        <rect x="90" y="54" width="10" height="18" fill="#9b7550" />
      </symbol>
    </svg>
  );
}

export const IconPlay = () => (
  <svg viewBox="0 0 10 10" aria-hidden="true">
    <path d="M2 1l7 4-7 4z" />
  </svg>
);

export const IconMic = ({
  size,
  style,
}: {
  size?: number;
  style?: React.CSSProperties;
}) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    style={style}
    aria-hidden="true"
  >
    <rect x="9" y="2" width="6" height="12" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0h-2a5 5 0 0 1-10 0zM11 18h2v4h-2z" />
  </svg>
);

export const IconPhone = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11 11 0 0 0 3.6.6 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.6 3.6a1 1 0 0 1-.25 1z" />
  </svg>
);

export const IconVideo = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <rect x="2" y="6" width="13" height="12" rx="3" />
    <path d="M16.5 10.2 22 7v10l-5.5-3.2z" />
  </svg>
);

export const IconMsg = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 3c5.5 0 10 3.6 10 8s-4.5 8-10 8c-1 0-2-.1-2.9-.3L4 21l1.3-4A7.6 7.6 0 0 1 2 11c0-4.4 4.5-8 10-8z" />
  </svg>
);

export const IconX = () => (
  <svg viewBox="0 0 12 12" aria-hidden="true">
    <path
      d="M2 2l8 8M10 2l-8 8"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
);

export const IconChev = () => (
  <svg className="chev" viewBox="0 0 8 14" aria-hidden="true">
    <path
      d="M1 1l6 6-6 6"
      stroke="currentColor"
      strokeWidth="2"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const IconSpark = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M11 2l1.9 5.6L18.5 9.5l-5.6 1.9L11 17l-1.9-5.6L3.5 9.5l5.6-1.9zM19 13l.9 2.6 2.6.9-2.6.9L19 20l-.9-2.6-2.6-.9 2.6-.9z" />
  </svg>
);

export const IconLock = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M7 10V7a5 5 0 0 1 10 0v3h1a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zm2 0h6V7a3 3 0 0 0-6 0z" />
  </svg>
);

export const IconPeople = ({ size = 24 }: { size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="#fff" aria-hidden="true">
    <circle cx="9" cy="8" r="4" />
    <path d="M1 20c0-4 3.6-6 8-6s8 2 8 6z" />
    <circle cx="17.5" cy="9" r="3" />
    <path d="M18 14c3 .3 5 2 5 5h-4.2c0-2-.6-3.7-.8-5z" />
  </svg>
);

export const IconHeart = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 21s-7-4.4-9.5-9A5.5 5.5 0 0 1 12 6a5.5 5.5 0 0 1 9.5 6c-2.5 4.6-9.5 9-9.5 9z" />
  </svg>
);

export const IconWarn = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 2 1 21h22zm-1 7h2v6h-2zm0 8h2v2h-2z" />
  </svg>
);

export const IconCheck = ({ size, fill }: { size?: number; fill?: string }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill={fill}
    aria-hidden="true"
  >
    <path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z" />
  </svg>
);

export const IconPin = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path
      fillRule="evenodd"
      d="M12 2a7 7 0 0 1 7 7c0 5-7 13-7 13S5 14 5 9a7 7 0 0 1 7-7zm0 4.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z"
    />
  </svg>
);

export const IconCamera = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M9 3h6l1.6 2H20a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h3.4zm3 5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9z" />
  </svg>
);

export const IconCalendar = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path
      fillRule="evenodd"
      d="M7 2h2v2h6V2h2v2h2a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2zM5 9v10h14V9zm2 2h3v3H7zm5 0h3v3h-3z"
    />
  </svg>
);

export const IconShield = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path
      d="M12 2l8 3v6c0 5-3.5 9.5-8 11-4.5-1.5-8-6-8-11V5z"
      fill="currentColor"
    />
    <path
      d="M8.5 12l2.5 2.5 4.5-5"
      stroke="var(--card)"
      strokeWidth="2"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
