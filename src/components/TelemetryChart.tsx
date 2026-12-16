"use client";

import { ForensicReport } from "@/lib/forensicEngine";

export default function TelemetryChart({ report }: { report: ForensicReport }) {
  const pts = report.trajectory;
  if (pts.length < 2) return null;

  const w = 600;
  const h = 160;
  const pad = 20;

  const maxPwm = 1900;
  const minPwm = 1000;
  const maxAlt = Math.max(...pts.map((p) => p.alt), 50);

  const pwmPath = pts
    .map((p, i) => {
      const x = pad + (i / (pts.length - 1)) * (w - pad * 2);
      const y = h - pad - ((p.avgPwm - minPwm) / (maxPwm - minPwm)) * (h - pad * 2);
      return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");

  const altPath = pts
    .map((p, i) => {
      const x = pad + (i / (pts.length - 1)) * (w - pad * 2);
      const y = h - pad - (p.alt / maxAlt) * (h - pad * 2);
      return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");

  const dropIdx = report.dropZone ? pts.findIndex((p) => p.timeSec === report.dropZone?.timeSec) : -1;
  const dropX = dropIdx >= 0 ? pad + (dropIdx / (pts.length - 1)) * (w - pad * 2) : -1;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-slate-200">ਮੋਟਰ ਪਾਵਰ (PWM) ਅਤੇ ਉਚਾਈ ਗ੍ਰਾਫ਼</span>
        <div className="flex gap-3 text-[11px]">
          <span className="text-amber-400">━ ਮੋਟਰ PWM (ਭਾਰ)</span>
          <span className="text-sky-400">━ ਉਚਾਈ (Altitude)</span>
          <span className="text-red-400">┆ Drop Point</span>
        </div>
      </div>

      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-40 bg-slate-950 rounded-lg border border-slate-800">
        {dropX > 0 && (
          <line x1={dropX} y1={10} x2={dropX} y2={h - 10} stroke="#ef4444" strokeWidth="2" strokeDasharray="4,4" />
        )}
        <path d={altPath} fill="none" stroke="#38bdf8" strokeWidth="2.5" />
        <path d={pwmPath} fill="none" stroke="#f59e0b" strokeWidth="2.5" />
      </svg>
      <p className="text-[11px] text-slate-400">
        * ਲਾਲ ਲਾਈਨ ਉਸ ਪਲ ਨੂੰ ਦਰਸਾਉਂਦੀ ਹੈ ਜਿੱਥੇ ਡਰੋਨ ਦੀ ਸਪੀਡ ਘਟੀ ਅਤੇ ਮੋਟਰ ਪਾਵਰ (PWM) ਅਚਾਨਕ ਡਿੱਗੀ (ਪੈਕੇਟ ਸੁੱਟਣ ਦਾ ਸਬੂਤ)।
      </p>
    </div>
  );
}
