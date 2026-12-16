"use client";

import { useEffect, useState } from "react";
import { Compass, Navigation, X } from "lucide-react";

interface FieldCompassProps {
  targetLat: number;
  targetLng: number;
  onClose: () => void;
}

function calcDistanceAndBearing(lat1: number, lon1: number, lat2: number, lon2: number) {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const R = 6371000;

  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const distance = Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));

  const y = Math.sin(dLon) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLon);
  const bearing = Math.round((toDeg(Math.atan2(y, x)) + 360) % 360);

  return { distance, bearing };
}

export default function FieldCompass({ targetLat, targetLng, onClose }: FieldCompassProps) {
  const [userPos, setUserPos] = useState<{ lat: number; lng: number } | null>(null);
  const [simOffset, setSimOffset] = useState(120); // ਟੈਸਟਿੰਗ ਲਈ ਦੂਰੀ ਸਲਾਈਡਰ
  const [gpsStatus, setGpsStatus] = useState("GPS ਸਿਗਨਲ ਲੱਭਿਆ ਜਾ ਰਿਹਾ ਹੈ...");

  useEffect(() => {
    if (!navigator.geolocation) {
      setGpsStatus("GPS ਉਪਲਬਧ ਨਹੀਂ (ਸਿਮੂਲੇਸ਼ਨ ਮੋਡ ਚਾਲੂ)");
      return;
    }
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        setUserPos({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setGpsStatus(`ਲਾਈਵ GPS ਐਕਟਿਵ (±${Math.round(pos.coords.accuracy)}m)`);
      },
      () => setGpsStatus("ਲਾਈਵ GPS ਬੰਦ ਹੈ — ਹੇਠਾਂ ਸਲਾਈਡਰ ਨਾਲ ਟੈਸਟ ਕਰੋ"),
      { enableHighAccuracy: true, timeout: 5000 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  const currentLat = userPos ? userPos.lat : targetLat - simOffset * 0.000008;
  const currentLng = userPos ? userPos.lng : targetLng - simOffset * 0.000005;
  const { distance, bearing } = calcDistanceAndBearing(currentLat, currentLng, targetLat, targetLng);

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full p-6 space-y-5 text-center relative">
        <button onClick={onClose} className="absolute top-4 right-4 text-slate-400 hover:text-white">
          <X className="w-6 h-6" />
        </button>

        <div className="flex items-center justify-center gap-2 text-amber-400 font-bold">
          <Compass className="w-6 h-6" />
          <span>ਜਵਾਨ ਪੈਦਲ ਨੈਵੀਗੇਸ਼ਨ (Go To Drop Zone)</span>
        </div>

        <p className="text-xs text-slate-400">{gpsStatus}</p>

        {/* Compass Dial */}
        <div className="w-48 h-48 mx-auto rounded-full border-4 border-slate-700 bg-slate-950 flex items-center justify-center relative shadow-inner">
          <span className="absolute top-2 text-xs font-bold text-red-400">N</span>
          <span className="absolute bottom-2 text-xs text-slate-500">S</span>
          <span className="absolute left-3 text-xs text-slate-500">W</span>
          <span className="absolute right-3 text-xs text-slate-500">E</span>
          <div style={{ transform: `rotate(${bearing}deg)` }} className="transition-transform duration-300">
            <Navigation className="w-16 h-16 text-emerald-400 fill-emerald-400/20" />
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
          <div className="text-3xl font-mono font-bold text-emerald-400">
            {distance < 15 ? "🎯 ਤੁਸੀਂ ਪੈਕੇਟ ਦੇ ਨੇੜੇ ਹੋ!" : `${distance} ਮੀਟਰ`}
          </div>
          <div className="text-xs text-slate-400 mt-1">
            ਦਿਸ਼ਾ (Bearing): {bearing}° • ਟਾਰਗੇਟ: {targetLat}, {targetLng}
          </div>
        </div>

        {!userPos && (
          <div className="space-y-1 text-left">
            <label className="text-xs text-slate-400">ਡੈਮੋ ਟੈਸਟ (ਖੇਤ ਵੱਲ ਪੈਦਲ ਤੁਰਨ ਦਾ ਅਭਿਆਸ):</label>
            <input
              type="range"
              min="0"
              max="300"
              value={simOffset}
              onChange={(e) => setSimOffset(Number(e.target.value))}
              className="w-full accent-amber-500"
            />
          </div>
        )}
      </div>
    </div>
  );
}
