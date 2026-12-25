import { useId } from "react";

/** A panoramic dial. The sun crosses the ridge from 6am to 6pm, then the moon. */
export function Horizon({ hour, dial = false }: { hour: number; dial?: boolean }) {
  const id = useId();
  const night = hour < 6 || hour >= 18;
  const phase = ((hour + 6) % 12) / 12;
  // Keep the arc clear of the digits on the compact clock face.
  const x = dial ? 348 + phase * 150 : 64 + phase * 512;
  const y = (dial ? 82 : 108) - Math.sin(phase * Math.PI) * (dial ? 46 : 62);
  return (
    <svg className="horizon" aria-hidden="true" viewBox="0 0 640 180" preserveAspectRatio="none">
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor={night ? "#101731" : "#364675"} />
          <stop offset=".52" stopColor={night ? "#404679" : "#aa89a6"} />
          <stop offset=".84" stopColor="currentColor" />
        </linearGradient>
        <radialGradient id={id + "-halo"}>
          <stop stopColor="currentColor" stopOpacity=".85" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path fill={`url(#${id})`} d="M0 0H640V180H0Z" />
      <circle cx={x} cy={y} r="117" fill={`url(#${id}-halo)`} />
      {night && <path stroke="#fff" strokeWidth="2" strokeLinecap="round" d="M60 32h.1m68 23h.1m37-39h.1m120 28h.1m157-11h.1m65 42h.1m45-57h.1m58 25h.1" />}
      <g transform={`translate(${x} ${y}) scale(${dial ? 1.03 : 1} 1)`} fill="#fff7d9">
        {night ? <path d="M4-14A15 15 0 1 0 15 5 14 14 0 0 1 4-14" /> : <circle r="17" />}
      </g>
      <path fill="#594975" opacity=".58" d="M0 93 50 76 83 94 120 75 162 104 190 97 227 111 270 106 316 119 344 105 362 108 422 81 453 96 511 68 552 82 600 53 640 75V180H0Z" />
      <path fill="#363856" d="M0 50 53 80 78 77 110 96 134 100 183 123 262 139 355 127 422 105 457 110 511 93 533 95 603 64 640 61V180H0Z" />
      <path fill="#171f38" d="M0 84 39 93 85 118 133 126 165 139 258 151 339 158 413 134 460 132 509 114 544 115 617 86 640 81V180H0Z" />
      <path fill="#0e1427" d="M0 111Q129 167 259 162T492 140L640 103V180H0Z" />
      {Array.from({ length: 42 }, (_, i) => {
        const pos = i * 16;
        const edge = Math.abs(pos - 320) / 320;
        const scale = .15 + edge * (.35 + ((i * 13) % 9) / 10);
        return <path key={i} fill="#0e1427" transform={`translate(${pos} ${174 - 54 * edge ** 2}) scale(${scale})`}
          d="M0-43 6-27 3-29 9-16 5-18 12 0H-12L-5-18-9-16-3-29-6-27Z" />;
      })}
    </svg>
  );
}
