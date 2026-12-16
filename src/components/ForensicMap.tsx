import { createCachedTileLayer } from "@/lib/offlineTileCache";
"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Play, RotateCcw, Layers } from "lucide-react";
import { ForensicReport } from "@/lib/forensicEngine";

export default function ForensicMap({ report }: { report: ForensicReport }) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const droneMarkerRef = useRef<L.CircleMarker | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const [mapMode, setMapMode] = useState<"hybrid" | "street">("hybrid");
  const [isPlaying, setIsPlaying] = useState(false);
  const [replayIndex, setReplayIndex] = useState(0);

  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapInstanceRef.current) mapInstanceRef.current.remove();

    const centerLat = report.dropZone ? report.dropZone.lat : report.launchPoint.lat;
    const centerLng = report.dropZone ? report.dropZone.lng : report.launchPoint.lng;
    const map = L.map(mapContainerRef.current).setView([centerLat, centerLng], 13);
    const syncCenter = () => { const c = map.getCenter(); (window as unknown as { __baazCenter?: { lat: number; lng: number } }).__baazCenter = { lat: c.lat, lng: c.lng }; };
    syncCenter();
    map.on("moveend", syncCenter);
    mapInstanceRef.current = map;

    if (mapMode === "hybrid") {
      // 1. ਅਸਲੀ ਸੈਟੇਲਾਈਟ ਤਸਵੀਰ
      createCachedTileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        { attribution: "BaazForensics Satellite GIS" }
      ).addTo(map);
      // 2. ਪਿੰਡਾਂ, ਸ਼ਹਿਰਾਂ, ਸੜਕਾਂ ਅਤੇ ਸਰਹੱਦਾਂ ਦੇ ਨਾਮ (Labels Overlay)
      createCachedTileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
        { opacity: 0.95 }
      ).addTo(map);
    } else {
      createCachedTileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "OpenStreetMap",
      }).addTo(map);
    }

    // ਪੂਰਾ ਡਰੋਨ ਰੂਟ
    const latLngs: L.LatLngExpression[] = report.trajectory.map((p) => [p.lat, p.lng]);
    const polyline = L.polyline(latLngs, { color: "#38bdf8", weight: 4, dashArray: "8, 6" }).addTo(map);

    // 1. Launch Point (ਪੱਕੇ ਨਾਮ ਸਮੇਤ)
    L.circleMarker([report.launchPoint.lat, report.launchPoint.lng], {
      radius: 9, fillColor: "#22c55e", color: "#fff", weight: 2, fillOpacity: 1,
    })
      .addTo(map)
      .bindTooltip(`🟢 ਉੱਡਿਆ (Take-off)<br/>${report.launchPoint.timestampStr}`, {
        permanent: true, direction: "top", offset: [0, -10],
      });

    // 2. Drop Zone (ਲਾਲ ਘੇਰਾ + ਪੱਕਾ ਨਾਮ)
    if (report.dropZone) {
      L.circle([report.dropZone.lat, report.dropZone.lng], {
        radius: 90, color: "#ef4444", fillColor: "#ef4444", fillOpacity: 0.3,
      }).addTo(map);

      L.circleMarker([report.dropZone.lat, report.dropZone.lng], {
        radius: 10, fillColor: "#ef4444", color: "#fff", weight: 2, fillOpacity: 1,
      })
        .addTo(map)
        .bindTooltip(`🔴 ਪੈਕੇਟ ਸੁੱਟਿਆ (Drop Zone)<br/>${report.dropZone.timestampStr} | PWM: ${report.dropZone.avgPwm}`, {
          permanent: true, direction: "bottom", offset: [0, 12],
        });
    }

    // 3. Capture Point (ਪੱਕੇ ਨਾਮ ਸਮੇਤ)
    L.circleMarker([report.capturePoint.lat, report.capturePoint.lng], {
      radius: 9, fillColor: "#eab308", color: "#fff", weight: 2, fillOpacity: 1,
    })
      .addTo(map)
      .bindTooltip(`🟡 ਫੜਿਆ ਗਿਆ (Capture)<br/>${report.capturePoint.timestampStr}`, {
        permanent: true, direction: "right", offset: [10, 0],
      });

    // ਲਾਈਵ ਰੀਪਲੇਅ ਡਰੋਨ ਮਾਰਕਰ
    const startPt = report.trajectory[0];
    droneMarkerRef.current = L.circleMarker([startPt.lat, startPt.lng], {
      radius: 8, fillColor: "#38bdf8", color: "#ffffff", weight: 3, fillOpacity: 1,
    }).addTo(map);

    map.fitBounds(polyline.getBounds(), { padding: [55, 55] });

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      map.remove();
      mapInstanceRef.current = null;
    };
  }, [report, mapMode]);

  // Flight Replay Animation
  useEffect(() => {
    if (!isPlaying) return;
    timerRef.current = setInterval(() => {
      setReplayIndex((prev) => {
        const next = prev + 1;
        if (next >= report.trajectory.length) {
          setIsPlaying(false);
          return report.trajectory.length - 1;
        }
        const pt = report.trajectory[next];
        if (droneMarkerRef.current) {
          droneMarkerRef.current.setLatLng([pt.lat, pt.lng]);
        }
        return next;
      });
    }, 450);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isPlaying, report.trajectory]);

  const currentPt = report.trajectory[replayIndex] || report.launchPoint;

  return (
    <div className="space-y-3">
      {/* Map Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              if (replayIndex >= report.trajectory.length - 1) setReplayIndex(0);
              setIsPlaying(!isPlaying);
            }}
            className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{isPlaying ? "ਰੋਕੋ (Pause)" : "ਉਡਾਣ ਰੀਪਲੇਅ (Replay)"}</span>
          </button>
          <button
            onClick={() => {
              setIsPlaying(false);
              setReplayIndex(0);
              if (droneMarkerRef.current) {
                droneMarkerRef.current.setLatLng([report.launchPoint.lat, report.launchPoint.lng]);
              }
            }}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            title="Reset"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        <button
          onClick={() => setMapMode(mapMode === "hybrid" ? "street" : "hybrid")}
          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
        >
          <Layers className="w-3.5 h-3.5 text-amber-400" />
          <span>{mapMode === "hybrid" ? "ਸਟ੍ਰੀਟ ਨਕਸ਼ਾ (Street)" : "ਸੈਟੇਲਾਈਟ + ਨਾਮ (Hybrid)"}</span>
        </button>
      </div>

      {/* Live Replay Telemetry Strip */}
      <div className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 flex flex-wrap justify-between gap-2 text-[11px] font-mono text-sky-300">
        <span>ਸਮਾਂ: {currentPt.timestampStr}</span>
        <span>ਉਚਾਈ: {currentPt.alt}m</span>
        <span>ਸਪੀਡ: {currentPt.speed} m/s</span>
        <span>ਮੋਟਰ PWM: {currentPt.avgPwm}</span>
      </div>

      <div ref={mapContainerRef} className="w-full h-[430px] rounded-xl border border-slate-700 z-0" />
    </div>
  );
}
