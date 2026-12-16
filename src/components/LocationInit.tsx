"use client";

import { useEffect, useState } from "react";
import { MapPin, AlertTriangle } from "lucide-react";

export default function LocationInit() {
  const [gpsWarning, setGpsWarning] = useState<string | null>(null);

  const requestGps = () => {
    if (typeof navigator !== "undefined" && "geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        () => setGpsWarning(null),
        (err) => {
          if (err.code === 1) {
            setGpsWarning("Location ਪਰਮਿਸ਼ਨ ਬੰਦ ਹੈ। App Info → Permissions ਵਿੱਚ ਜਾ ਕੇ Location Allow ਕਰੋ।");
          } else {
            setGpsWarning("ਫੋਨ ਦੀ Location (GPS) ਬੰਦ ਹੈ। ਕਿਰਪਾ ਕਰਕੇ ਉੱਪਰੋਂ Location ਚਾਲੂ ਕਰੋ।");
          }
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    }
  };

  useEffect(() => {
    requestGps();
  }, []);

  if (!gpsWarning) return null;

  return (
    <div className="bg-amber-950 border-b border-amber-600/60 text-amber-200 px-4 py-2.5 text-xs flex items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
        <span>{gpsWarning}</span>
      </div>
      <button
        onClick={requestGps}
        className="bg-amber-500 text-slate-950 font-bold px-2.5 py-1 rounded shrink-0 flex items-center gap-1 cursor-pointer"
      >
        <MapPin className="w-3 h-3" /> ਦੁਬਾਰਾ ਚੈੱਕ ਕਰੋ
      </button>
    </div>
  );
}
