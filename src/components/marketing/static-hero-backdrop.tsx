import type { SceneShapeKey } from "./scenes-config";

export function StaticHeroBackdrop({ shapeKey }: { shapeKey: SceneShapeKey }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden bg-[#050608]"
    >
      {/* Ambient deep space gradient */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_68%_45%,rgba(36,107,253,0.22)_0%,rgba(107,77,255,0.1)_32%,rgba(5,6,8,0.96)_72%)]" />

      {/* Centerpiece visual artwork on desktop right/center */}
      <div className="absolute right-[-12%] top-1/2 h-[34rem] w-[34rem] -translate-y-1/2 opacity-80 sm:right-[4%] sm:h-[40rem] sm:w-[40rem]">
        <svg viewBox="0 0 400 400" className="h-full w-full">
          <defs>
            <radialGradient id="lifeos-orb-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#4FD1FF" stopOpacity="0.65" />
              <stop offset="45%" stopColor="#246BFD" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#6B4DFF" stopOpacity="0" />
            </radialGradient>
          </defs>

          <circle cx="200" cy="185" r="145" fill="url(#lifeos-orb-glow)" />

          {/* Concentric floor ripple rings */}
          <ellipse cx="200" cy="318" rx="145" ry="26" fill="none" stroke="#246BFD" strokeOpacity="0.28" strokeWidth="1" />
          <ellipse cx="200" cy="318" rx="105" ry="18" fill="none" stroke="#4FD1FF" strokeOpacity="0.32" strokeWidth="1" />
          <ellipse cx="200" cy="318" rx="64" ry="11" fill="none" stroke="#8A5CFF" strokeOpacity="0.3" strokeWidth="1" />

          {(shapeKey === "orb" || shapeKey === "unified_orb") && (
            <g>
              <circle cx="200" cy="180" r="88" fill="none" stroke="#4FD1FF" strokeOpacity="0.4" strokeWidth="1.2" strokeDasharray="3 5" />
              <circle cx="200" cy="180" r="62" fill="none" stroke="#246BFD" strokeOpacity="0.55" strokeWidth="1" />
              <ellipse cx="200" cy="180" rx="126" ry="34" transform="rotate(-14 200 180)" fill="none" stroke="#8A5CFF" strokeOpacity="0.45" strokeWidth="1" />
            </g>
          )}

          {shapeKey === "tree" && (
            <g stroke="#4FD1FF" strokeOpacity="0.6" strokeWidth="1.5" fill="none">
              <path d="M200 295 L200 185" />
              <path d="M200 225 L155 170 M200 225 L245 172" />
              <path d="M200 185 L168 128 M200 185 L200 112 M200 185 L234 128" />
              <circle cx="155" cy="170" r="18" stroke="#246BFD" strokeOpacity="0.45" />
              <circle cx="245" cy="172" r="18" stroke="#246BFD" strokeOpacity="0.45" />
              <circle cx="200" cy="112" r="24" stroke="#00D5FF" strokeOpacity="0.5" />
            </g>
          )}

          {shapeKey === "constellation" && (
            <g>
              <path d="M90 235 Q145 175 200 190 T315 125" fill="none" stroke="#4FD1FF" strokeOpacity="0.55" strokeWidth="1.5" />
              {[
                [90, 235],
                [145, 192],
                [200, 190],
                [256, 154],
                [315, 125],
              ].map(([cx, cy], idx) => (
                <g key={idx}>
                  <circle cx={cx} cy={cy} r="12" fill="#246BFD" fillOpacity="0.22" stroke="#4FD1FF" strokeOpacity="0.65" />
                  <circle cx={cx} cy={cy} r="3.5" fill="#FFFFFF" />
                </g>
              ))}
            </g>
          )}

          {shapeKey === "cube" && (
            <g stroke="#4FD1FF" strokeOpacity="0.6" strokeWidth="1.25" fill="none">
              <polygon points="145,130 255,130 255,240 145,240" />
              <polygon points="175,102 285,102 285,212 175,212" stroke="#8A5CFF" strokeOpacity="0.55" />
              <line x1="145" y1="130" x2="175" y2="102" />
              <line x1="255" y1="130" x2="285" y2="102" />
              <line x1="255" y1="240" x2="285" y2="212" />
              <line x1="145" y1="240" x2="175" y2="212" />
              <circle cx="215" cy="171" r="14" fill="#246BFD" fillOpacity="0.3" />
            </g>
          )}
        </svg>
      </div>
    </div>
  );
}
