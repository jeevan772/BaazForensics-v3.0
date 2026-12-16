"use client";

import { useEffect, useState } from "react";
import { Download, CheckCircle2, HardDrive } from "lucide-react";
import { getCachedTileCount, precacheBorderSector } from "@/lib/offlineTileCache";

export default function OfflineMapBar() {
  const [tileCount, setTileCount] = useState<number>(0);
  const [downloading, setDownloading] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);

  useEffect(() => {
    getCachedTileCount().then(setTileCount);
  }, []);

  const handleSaveSector = async () => {
    if (downloading) return;
    setDownloading(true);
    setProgress(1);

    const win = window as unknown as { __baazCenter?: { lat: number; lng: number } };
    const lat = win.__baazCenter?.lat ?? 31.14715;
    const lng = win.__baazCenter?.lng ?? 74.2768;

    const updatedCount = await precacheBorderSector(lat, lng, (pct) => {
      setProgress(pct);
    });
    setTileCount(updatedCount);
    setDownloading(false);
  };

  return (
    <div className="mb-3 bg-slate-900/90 border border-emerald-500/30 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
      <div className="flex items-center gap-2 text-slate-300">
        <HardDrive className="w-4 h-4 text-emerald-400 shrink-0" />
        <span>
          ਔਫਲਾਈਨ ਨਕਸ਼ਾ ਟਾਈਲ: <strong className="text-emerald-400">{tileCount}</strong> ਸੇਵ
        </span>
      </div>

      <button
        onClick={handleSaveSector}
        disabled={downloading}
        className="bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 text-white font-semibold px-3 py-1.5 rounded-lg flex items-center gap-1.5 shrink-0 cursor-pointer transition"
      >
        {downloading ? (
          <>
            <Download className="w-3.5 h-3.5 animate-bounce" />
            <span>ਸੇਵ ਹੋ ਰਿਹਾ ਹੈ ({progress}%)</span>
          </>
        ) : tileCount > 0 ? (
          <>
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>ਸੈਕਟਰ ਅੱਪਡੇਟ ਕਰੋ</span>
          </>
        ) : (
          <>
            <Download className="w-3.5 h-3.5" />
            <span>ਔਫਲਾਈਨ ਨਕਸ਼ਾ ਸੇਵ ਕਰੋ</span>
          </>
        )}
      </button>
    </div>
  );
}
