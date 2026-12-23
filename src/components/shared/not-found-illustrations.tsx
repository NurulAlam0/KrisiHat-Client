/**
 * Editorial rural-path illustrations from the 404 Stitch exports.
 * Desktop and mobile use their own simplified compositions, so both are
 * rendered and toggled with responsive visibility.
 */
export function NotFoundIllustrationDesktop() {
  return (
    <svg
      viewBox="0 0 400 220"
      className="hidden h-auto w-full md:block"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Winding rural path through green crop fields with a signpost pointing in the wrong direction"
    >
      {/* Sky / horizon */}
      <rect width="400" height="220" rx="6" fill="#F7F5ED" />
      <circle
        cx="328"
        cy="52"
        r="22"
        fill="#F7EAE0"
        stroke="#A86F43"
        strokeWidth="1.2"
        strokeOpacity="0.4"
      />
      {/* Distant paddy hills */}
      <path d="M0 132 Q95 92 200 120 T400 115 L400 220 L0 220 Z" fill="#DCE9DF" />
      <path d="M0 150 Q120 116 245 144 T400 136 L400 220 L0 220 Z" fill="#EBF3EA" />
      {/* Crop field furrows */}
      <path
        d="M24 176 Q90 164 150 170"
        stroke="#527B45"
        strokeWidth="1.5"
        strokeOpacity="0.35"
        strokeLinecap="round"
      />
      <path
        d="M260 168 Q325 158 378 168"
        stroke="#527B45"
        strokeWidth="1.5"
        strokeOpacity="0.35"
        strokeLinecap="round"
      />
      <path
        d="M20 198 Q85 186 135 192"
        stroke="#527B45"
        strokeWidth="1.5"
        strokeOpacity="0.35"
        strokeLinecap="round"
      />
      {/* Winding rural path */}
      <path
        d="M188 128 C176 150 232 166 196 188 C176 200 156 210 144 220 L248 220 C252 202 222 188 214 170 C206 152 210 138 198 128 Z"
        fill="#F7EAE0"
        stroke="#A86F43"
        strokeWidth="1.5"
        strokeOpacity="0.6"
      />
      {/* Botanical rice stalks */}
      <path
        d="M96 168 C94 154 88 144 82 138 M96 168 C98 152 104 142 110 136 M96 168 L96 134"
        stroke="#234B35"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M306 162 C304 148 298 138 292 134 M306 162 C308 146 314 138 320 132 M306 162 L306 128"
        stroke="#527B45"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {/* Wooden signpost */}
      <rect x="195" y="64" width="10" height="84" rx="2" fill="#A86F43" />
      {/* Left sign (wrong direction) */}
      <path
        d="M196 72 L134 72 L122 82 L134 92 L196 92 Z"
        fill="#FFFFFF"
        stroke="#A86F43"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <text
        x="158"
        y="86"
        textAnchor="middle"
        fill="#234B35"
        className="font-mono text-[11px] font-semibold"
      >
        404 ?
      </text>
      {/* Right sign (harvests) */}
      <path d="M204 98 L266 98 L278 108 L266 118 L204 118 Z" fill="#234B35" />
      <text
        x="238"
        y="112"
        textAnchor="middle"
        fill="#FFFFFF"
        className="font-label text-[10px] font-bold"
      >
        HARVESTS
      </text>
    </svg>
  );
}

export function NotFoundIllustrationMobile() {
  return (
    <svg
      viewBox="0 0 360 170"
      className="h-auto w-full md:hidden"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Rural path and signpost illustration"
    >
      <rect width="360" height="170" rx="6" fill="#F7F5ED" />
      <path d="M0 108 Q90 78 180 98 T360 95 L360 170 L0 170 Z" fill="#DCE9DF" />
      <path
        d="M168 102 C158 122 208 134 176 152 C160 160 144 166 134 170 L224 170 C226 156 200 148 194 134 C188 120 190 110 178 102 Z"
        fill="#F7EAE0"
        stroke="#A86F43"
        strokeWidth="1.5"
        strokeOpacity="0.6"
      />
      <rect x="175" y="42" width="10" height="72" rx="2" fill="#A86F43" />
      <path
        d="M176 48 L120 48 L110 58 L120 68 L176 68 Z"
        fill="#FFFFFF"
        stroke="#A86F43"
        strokeWidth="1.6"
      />
      <text
        x="142"
        y="62"
        textAnchor="middle"
        fill="#234B35"
        className="font-mono text-[10px] font-semibold"
      >
        404 ?
      </text>
      <path d="M184 74 L240 74 L250 84 L240 94 L184 94 Z" fill="#234B35" />
      <text
        x="215"
        y="88"
        textAnchor="middle"
        fill="#FFFFFF"
        className="font-label text-[9px] font-bold"
      >
        HARVESTS
      </text>
    </svg>
  );
}
