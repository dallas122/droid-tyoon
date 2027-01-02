import React from "react";

export function WorkScene({ role, pct, name }: { role: string; pct: number; name?: string }) {
  const fill = Math.max(0, Math.min(100, pct));
  const accent = role === "navigator" ? "#7ee0ff" : role === "vanguard" ? "#ff7a8a" : "#ffc857";
  const kind = role === "navigator" ? "mission-astro" : role === "vanguard" ? "mission-battle" : "mission-worker";
  const uid = "ms-" + kind;
  return (
    <div className={"mission-scene " + kind + " relative h-[72px] w-full overflow-hidden rounded-sm bg-ink"}>
      <svg viewBox="0 0 320 72" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id={uid + "bay"} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#171d33" />
            <stop offset="1" stopColor="#0c1020" />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="320" height="72" fill={"url(#" + uid + "bay)"} />

        {role === "vanguard" && (
          <g>
            <g stroke="#33406a" strokeWidth="0.6" opacity="0.6">
              <path d="M0 58 H320 M0 66 H320" />
              <path d="M30 54 L14 72 M90 54 L80 72 M160 54 V72 M230 54 L240 72 M290 54 L306 72" />
              <path d="M0 20 H320 M0 38 H320" opacity="0.35" />
            </g>
            {/* Vanguard bot: armored chassis, visor, blaster arm */}
            <g className="ms-battle-bot">
              <rect x="22" y="30" width="30" height="24" rx="4" fill="#2b355c" stroke="#ff7a8a" strokeWidth="1.3" />
              <path d="M24 34 H50 M24 50 H50" stroke="#ff7a8a" strokeWidth="0.8" opacity="0.6" />
              <rect x="27" y="16" width="20" height="14" rx="3" fill="#222a48" stroke="#ff7a8a" strokeWidth="1.3" />
              <rect x="30" y="21" width="14" height="3.5" rx="1.5" fill="#ff7a8a" className="ms-visor" />
              <path d="M37 16 V10" stroke="#ff7a8a" strokeWidth="1.2" />
              <circle cx="37" cy="9" r="1.6" fill="#ffc857" />
              <rect x="28" y="54" width="6" height="8" rx="1.5" fill="#222a48" stroke="#8f9cc9" />
              <rect x="40" y="54" width="6" height="8" rx="1.5" fill="#222a48" stroke="#8f9cc9" />
              <rect x="14" y="34" width="8" height="12" rx="2" fill="#222a48" stroke="#8f9cc9" />
              <g className="ms-pulse">
                <rect x="52" y="36" width="20" height="6" rx="2" fill="#33406a" stroke="#ff7a8a" strokeWidth="1" />
                <rect x="70" y="37" width="6" height="4" fill="#ffc857" />
              </g>
            </g>
            <g className="ms-bolt ms-bolt-a"><rect x="78" y="37.5" width="14" height="3" rx="1.5" fill="#ff7a8a" /><rect x="80" y="38.3" width="8" height="1.4" rx="0.7" fill="#fff6d6" /></g>
            <g className="ms-bolt ms-bolt-b"><rect x="78" y="37.5" width="14" height="3" rx="1.5" fill="#ffc857" /><rect x="80" y="38.3" width="8" height="1.4" rx="0.7" fill="#fff6d6" /></g>
            {/* target drone */}
            <g className="ms-target">
              <circle cx="262" cy="36" r="13" fill="#222a48" stroke="#b388ff" strokeWidth="1.4" />
              <circle cx="262" cy="36" r="6" fill="#0c1020" stroke="#ff7a8a" strokeWidth="1.2" className="ms-target-core" />
              <path d="M246 30 L238 24 M278 30 L286 24 M246 42 L238 48 M278 42 L286 48" stroke="#8f9cc9" strokeWidth="2" strokeLinecap="round" />
              <circle cx="262" cy="36" r="18" fill="none" stroke="#ff7a8a" strokeWidth="0.8" strokeDasharray="3 4" opacity="0.7" />
            </g>
            <g className="ms-impact">
              <circle cx="246" cy="36" r="5" fill="#fff6d6" />
              <path d="M246 36 L238 28 M246 36 L236 36 M246 36 L239 44 M246 36 L250 26 M246 36 L251 46" stroke="#ffc857" strokeWidth="1.4" strokeLinecap="round" />
            </g>
          </g>
        )}

        {role === "navigator" && (
          <g>
            <g className="ms-stars" fill="#f7f4ef">
              <circle cx="20" cy="12" r="1" /><circle cx="70" cy="50" r="0.8" /><circle cx="120" cy="18" r="1.1" /><circle cx="170" cy="58" r="0.8" />
              <circle cx="210" cy="10" r="1" /><circle cx="250" cy="46" r="0.9" /><circle cx="300" cy="22" r="1" /><circle cx="40" cy="34" r="0.7" />
              <circle cx="150" cy="40" r="0.7" /><circle cx="280" cy="62" r="0.8" /><circle cx="340" cy="12" r="1" /><circle cx="390" cy="50" r="0.8" />
              <circle cx="440" cy="18" r="1.1" /><circle cx="490" cy="58" r="0.8" /><circle cx="530" cy="10" r="1" /><circle cx="570" cy="46" r="0.9" /><circle cx="620" cy="22" r="1" />
            </g>
            <g stroke="#33406a" strokeWidth="0.6" opacity="0.7">
              <circle cx="262" cy="36" r="24" fill="none" />
              <circle cx="262" cy="36" r="15" fill="none" />
              <circle cx="262" cy="36" r="6" fill="none" />
              <path d="M238 36 H286 M262 12 V60" />
            </g>
            <g className="ms-radar">
              <path d="M262 36 L262 12 A24 24 0 0 1 283 24 Z" fill="#7ee0ff" opacity="0.28" />
              <path d="M262 36 L262 12" stroke="#7ee0ff" strokeWidth="1.2" />
            </g>
            <circle cx="276" cy="26" r="2" fill="#ffc857" className="ms-beacon" />
            <circle cx="250" cy="48" r="1.6" fill="#b388ff" className="ms-beacon ms-beacon-b" />
            {/* navigator: domed head, optic lens, utility panel */}
            <g className="ms-navigator-bot">
              <path d="M30 30 A20 20 0 0 1 70 30 Z" fill="#2b355c" stroke="#7ee0ff" strokeWidth="1.3" />
              <circle cx="50" cy="22" r="4" fill="#0c1020" stroke="#7ee0ff" strokeWidth="1" />
              <circle cx="50" cy="22" r="2" fill="#7ee0ff" className="ms-lens" />
              <rect x="28" y="30" width="44" height="26" rx="3" fill="#222a48" stroke="#7ee0ff" strokeWidth="1.3" />
              <rect x="34" y="35" width="14" height="8" rx="1.5" fill="#0c1020" stroke="#b388ff" strokeWidth="0.9" />
              <rect x="52" y="35" width="14" height="4" rx="1" fill="#ffc857" opacity="0.85" />
              <circle cx="56" cy="47" r="2" fill="#ff7a8a" className="ms-panel-light" />
              <circle cx="63" cy="47" r="2" fill="#7ee0ff" className="ms-panel-light ms-beacon-b" />
              <rect x="20" y="32" width="8" height="24" rx="3" fill="#222a48" stroke="#8f9cc9" />
              <rect x="72" y="32" width="8" height="24" rx="3" fill="#222a48" stroke="#8f9cc9" />
              <rect x="18" y="55" width="12" height="4" rx="1.5" fill="#33406a" />
              <rect x="70" y="55" width="12" height="4" rx="1.5" fill="#33406a" />
              <rect x="44" y="56" width="12" height="5" rx="2" fill="#33406a" />
            </g>
            <path d="M86 60 H230" stroke="#7ee0ff" strokeWidth="0.8" strokeDasharray="4 5" className="ms-telemetry" opacity="0.8" />
          </g>
        )}

        {role !== "vanguard" && role !== "navigator" && (
          <g>
            <g stroke="#33406a" strokeWidth="0.6" opacity="0.6">
              <path d="M0 60 H320" />
              <path d="M20 60 L8 72 M80 60 L72 72 M160 60 V72 M240 60 L248 72 M300 60 L312 72" />
            </g>
            {/* power conduit / reactor core */}
            <rect x="196" y="30" width="110" height="8" rx="3" fill="#222a48" stroke="#33406a" />
            <rect x="198" y="32.5" width="106" height="3" rx="1.5" fill="#7ee0ff" className="ms-flow" />
            <circle cx="262" cy="34" r="17" fill="#222a48" stroke="#ffc857" strokeWidth="1.4" />
            <circle cx="262" cy="34" r="9" fill="#0c1020" stroke="#7ee0ff" strokeWidth="1.2" className="ms-core" />
            <circle cx="262" cy="34" r="4" fill="#7ee0ff" className="ms-core" />
            <g className="ms-hazard">
              <rect x="206" y="50" width="52" height="6" fill="#ffc857" opacity="0.8" />
              <path d="M208 56 L214 50 M218 56 L224 50 M228 56 L234 50 M238 56 L244 50 M248 56 L254 50" stroke="#0c1020" strokeWidth="3" />
            </g>
            {/* worker bot: boxy chassis, hazard stripe, dual clamp arms */}
            <g className="ms-worker-bot">
              <rect x="30" y="26" width="40" height="30" rx="3" fill="#2b355c" stroke="#ffc857" strokeWidth="1.3" />
              <path d="M32 48 H68" stroke="#ffc857" strokeWidth="3" strokeDasharray="4 3" opacity="0.8" />
              <rect x="38" y="14" width="24" height="12" rx="2" fill="#222a48" stroke="#ffc857" strokeWidth="1.2" />
              <rect x="42" y="18" width="16" height="3.5" rx="1.5" fill="#7ee0ff" className="ms-visor" />
              <rect x="36" y="56" width="10" height="6" rx="1.5" fill="#33406a" />
              <rect x="54" y="56" width="10" height="6" rx="1.5" fill="#33406a" />
            </g>
            <g className="ms-clamp-top">
              <path d="M70 32 L120 26 L170 34" stroke="#8f9cc9" strokeWidth="4.5" strokeLinecap="round" fill="none" />
              <circle cx="120" cy="26" r="3.5" fill="#222a48" stroke="#ffc857" strokeWidth="1.2" />
              <path d="M170 34 L182 30 M170 34 L182 39" stroke="#ffc857" strokeWidth="2" strokeLinecap="round" />
            </g>
            <g className="ms-clamp-bottom">
              <path d="M70 42 L118 50 L168 40" stroke="#8f9cc9" strokeWidth="4.5" strokeLinecap="round" fill="none" />
              <circle cx="118" cy="50" r="3.5" fill="#222a48" stroke="#ffc857" strokeWidth="1.2" />
              <path d="M168 40 L181 36 M168 40 L181 45" stroke="#ffc857" strokeWidth="2" strokeLinecap="round" />
            </g>
            <g className="ms-weld">
              <circle cx="184" cy="36" r="3.2" fill="#fff6d6" />
              <path d="M184 36 L192 28 M184 36 L194 37 M184 36 L191 45 M184 36 L178 27 M184 36 L177 44" stroke="#ffc857" strokeWidth="1.3" strokeLinecap="round" />
            </g>
          </g>
        )}
      </svg>
      <div className="absolute inset-x-2 bottom-1 h-1 overflow-hidden rounded-full bg-raised">
        <div className="h-full" style={{ width: fill + "%", background: accent }} />
      </div>
      <div className="absolute right-2 top-1 text-[10px] text-paper">{Math.round(fill)}%{name ? " · " + name : ""}</div>
    </div>
  );
}

export function BuildArms({ active, pct, name: _name, station, tap }: { active: boolean; pct: number; name?: string; station: number; tap?: { at: number; crit: boolean } | null }) {
  const fill = Math.max(0, Math.min(100, pct));
  const uid = "arms" + station;
  return (
    <div className={"build-arms relative w-full overflow-hidden " + (active ? "is-active" : "is-idle") + (active && tap ? " tap-pulse" : "")} style={{ height: 58 }}>
      {active && tap && <span key={tap.at} className={"build-tap-flash" + (tap.crit ? " is-crit" : "")} aria-hidden="true" />}
      <svg viewBox="0 12 320 76" preserveAspectRatio="xMidYMid meet" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id={uid + "bay"} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#171d33" />
            <stop offset="1" stopColor="#0c1020" />
          </linearGradient>
          <radialGradient id={uid + "glow"} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#7ee0ff" stopOpacity="0.55" />
            <stop offset="1" stopColor="#7ee0ff" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect x="0" y="0" width="320" height="92" fill={"url(#" + uid + "bay)"} />
        <g stroke="#33406a" strokeWidth="0.6" opacity="0.55">
          <path d="M0 78 H320 M0 84 H320" />
          <path d="M40 74 L20 92 M100 74 L90 92 M160 74 V92 M220 74 L230 92 M280 74 L300 92" />
        </g>
        <rect x="118" y="72" width="84" height="6" rx="2" fill="#222a48" stroke="#33406a" />
        <ellipse cx="160" cy="72" rx="46" ry="5" fill={"url(#" + uid + "glow)"} className="arms-glow" />

        <g className="arms-bot" opacity={active ? 0.35 + fill / 160 : 0.25}>
          <rect x="146" y="40" width="28" height="24" rx="6" fill="#2b355c" stroke="#7ee0ff" strokeWidth="1.2" />
          <rect x="150" y="26" width="20" height="15" rx="5" fill="#222a48" stroke="#7ee0ff" strokeWidth="1.2" />
          <circle cx="156" cy="33" r="2" fill="#ffc857" className="arms-eye" />
          <circle cx="164" cy="33" r="2" fill="#ffc857" className="arms-eye" />
          <rect x="138" y="44" width="7" height="14" rx="3" fill="#222a48" stroke="#7ee0ff" strokeWidth="1" />
          <rect x="175" y="44" width="7" height="14" rx="3" fill="#222a48" stroke="#7ee0ff" strokeWidth="1" />
          <rect x="150" y="64" width="7" height="8" rx="2" fill="#222a48" stroke="#7ee0ff" strokeWidth="1" />
          <rect x="163" y="64" width="7" height="8" rx="2" fill="#222a48" stroke="#7ee0ff" strokeWidth="1" />
          <path d="M160 26 V20" stroke="#7ee0ff" strokeWidth="1.2" />
          <circle cx="160" cy="19" r="1.6" fill="#ff7a8a" />
        </g>

        {active && <rect className="arms-scan" x="136" y="18" width="48" height="1.5" fill="#7ee0ff" opacity="0.8" />}

        <g className="arms-left">
          <rect x="8" y="70" width="22" height="10" rx="2" fill="#33406a" />
          <g className="arms-left-shoulder">
            <circle cx="19" cy="72" r="5" fill="#222a48" stroke="#7ee0ff" strokeWidth="1.4" />
            <path d="M19 72 L52 40" stroke="#8f9cc9" strokeWidth="5" strokeLinecap="round" />
            <path d="M19 72 L52 40" stroke="#7ee0ff" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
            <g className="arms-left-elbow">
              <circle cx="52" cy="40" r="4.5" fill="#222a48" stroke="#ffc857" strokeWidth="1.4" />
              <path d="M52 40 L112 50" stroke="#8f9cc9" strokeWidth="4.5" strokeLinecap="round" />
              <path d="M52 40 L112 50" stroke="#7ee0ff" strokeWidth="1.1" strokeLinecap="round" opacity="0.7" />
              <g className="arms-left-wrist">
                <circle cx="112" cy="50" r="3.2" fill="#222a48" stroke="#7ee0ff" strokeWidth="1.2" />
                <path d="M112 50 L132 52" stroke="#8f9cc9" strokeWidth="3.5" strokeLinecap="round" />
                <path d="M132 49 L144 52 L132 55 Z" fill="#ffc857" />
                <g className="arms-spark">
                  <circle cx="146" cy="52" r="3" fill="#fff6d6" />
                  <path d="M146 52 L154 46 M146 52 L155 53 M146 52 L153 59 M146 52 L140 60 M146 52 L149 44" stroke="#ffc857" strokeWidth="1.2" strokeLinecap="round" />
                </g>
              </g>
            </g>
          </g>
        </g>

        <g className="arms-right">
          <rect x="290" y="70" width="22" height="10" rx="2" fill="#33406a" />
          <g className="arms-right-shoulder">
            <circle cx="301" cy="72" r="5" fill="#222a48" stroke="#7ee0ff" strokeWidth="1.4" />
            <path d="M301 72 L268 40" stroke="#8f9cc9" strokeWidth="5" strokeLinecap="round" />
            <path d="M301 72 L268 40" stroke="#7ee0ff" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
            <g className="arms-right-elbow">
              <circle cx="268" cy="40" r="4.5" fill="#222a48" stroke="#ffc857" strokeWidth="1.4" />
              <path d="M268 40 L208 50" stroke="#8f9cc9" strokeWidth="4.5" strokeLinecap="round" />
              <path d="M268 40 L208 50" stroke="#7ee0ff" strokeWidth="1.1" strokeLinecap="round" opacity="0.7" />
              <g className="arms-right-wrist">
                <circle cx="208" cy="50" r="3.2" fill="#222a48" stroke="#7ee0ff" strokeWidth="1.2" />
                <path d="M208 50 L188 52" stroke="#8f9cc9" strokeWidth="3.5" strokeLinecap="round" />
                <path d="M188 48 L177 46 M188 56 L177 58" stroke="#ffc857" strokeWidth="2" strokeLinecap="round" />
                <circle cx="176" cy="52" r="2.2" fill="#b388ff" className="arms-grip" />
              </g>
            </g>
          </g>
        </g>
      </svg>
      <div className="pointer-events-none absolute left-1.5 top-0.5 text-[9px] font-medium text-paper/90">
        S{station}
      </div>
      {active && <div className="pointer-events-none absolute right-1.5 top-0.5 text-[9px] text-steel">{Math.round(fill)}%</div>}
      {!active && <div className="pointer-events-none absolute right-1.5 top-0.5 text-[9px] uppercase tracking-wider text-faint">idle</div>}
    </div>
  );
}

export const MissionScene = React.memo(function MissionScene({ role, pct }: { role: string; pct: number }) {
  return <WorkScene role={role} pct={Math.round(pct)} />;
});

