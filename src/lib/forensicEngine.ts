export interface TelemetryPoint {
  timeSec: number;
  timestampStr: string;
  lat: number;
  lng: number;
  alt: number;
  speed: number;
  avgPwm: number;
}

export interface ForensicReport {
  fileName: string;
  fileSizeKB: number;
  sha256Hash: string;
  analysisDate: string;
  launchPoint: TelemetryPoint;
  capturePoint: TelemetryPoint;
  dropZone: TelemetryPoint | null;
  maxAltitude: number;
  totalDistanceKm: number;
  flightDurationSec: number;
  towerDumpWindow: { start: string; end: string; radiusMeters: number };
  trajectory: TelemetryPoint[];
}

export async function computeSHA256(buffer: ArrayBuffer): Promise<string> {
  const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(hashBuffer)).map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371, dLat = ((lat2 - lat1) * Math.PI) / 180, dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function gpsWeekMsToDate(gwk: number, gms: number): Date {
  return new Date(Date.UTC(1980, 0, 6) + gwk * 7 * 86400000 + gms - 18000);
}

function shiftTimeString(timeStr: string, offsetMin: number): string {
  const m = timeStr.match(/(\d{1,2}):(\d{2}):(\d{2})\s*(AM|PM)/i);
  if (!m) return timeStr;
  let h = parseInt(m[1], 10);
  if (m[4].toUpperCase() === "PM" && h !== 12) h += 12;
  if (m[4].toUpperCase() === "AM" && h === 12) h = 0;
  const d = new Date();
  d.setHours(h, parseInt(m[2], 10) + offsetMin, parseInt(m[3], 10), 0);
  return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true });
}

function parseArduPilotBin(buffer: ArrayBuffer): TelemetryPoint[] {
  const view = new DataView(buffer), len = buffer.byteLength;
  const formats: Record<number, { name: string; length: number; format: string; labels: string[] }> = {};
  const points: TelemetryPoint[] = [];
  let lastPwm = 1550, offset = 0;
  while (offset < len - 3) {
    if (view.getUint8(offset) !== 0xa3 || view.getUint8(offset + 1) !== 0x95) { offset++; continue; }
    const msgType = view.getUint8(offset + 2);
    if (msgType === 128 && offset + 89 <= len) {
      const dec = new TextDecoder();
      formats[view.getUint8(offset + 3)] = {
        name: dec.decode(new Uint8Array(buffer, offset + 5, 4)).replace(/\0/g, ""),
        length: view.getUint8(offset + 4),
        format: dec.decode(new Uint8Array(buffer, offset + 9, 16)).replace(/\0/g, ""),
        labels: dec.decode(new Uint8Array(buffer, offset + 25, 64)).replace(/\0/g, "").split(","),
      };
      offset += 89; continue;
    }
    const fmt = formats[msgType];
    if (!fmt || !fmt.length || offset + fmt.length > len) { offset++; continue; }
    if (fmt.name === "GPS" || fmt.name === "RCOU") {
      let ptr = offset + 3;
      const v: Record<string, number> = {};
      for (let i = 0; i < fmt.format.length && ptr < offset + fmt.length; i++) {
        const ch = fmt.format[i], lbl = fmt.labels[i] || `f${i}`;
        if (ch === "b") { v[lbl] = view.getInt8(ptr); ptr += 1; }
        else if (ch === "B" || ch === "M") { v[lbl] = view.getUint8(ptr); ptr += 1; }
        else if (ch === "h") { v[lbl] = view.getInt16(ptr, true); ptr += 2; }
        else if ("HcC".includes(ch)) { v[lbl] = view.getUint16(ptr, true); ptr += 2; }
        else if (ch === "i" || ch === "L") { v[lbl] = view.getInt32(ptr, true); ptr += 4; }
        else if ("IeE".includes(ch)) { v[lbl] = view.getUint32(ptr, true); ptr += 4; }
        else if (ch === "f") { v[lbl] = view.getFloat32(ptr, true); ptr += 4; }
        else if (ch === "d") { v[lbl] = view.getFloat64(ptr, true); ptr += 8; }
        else if (ch === "q" || ch === "Q") { v[lbl] = Number(view.getBigInt64(ptr, true)); ptr += 8; }
        else if (ch === "n") ptr += 4;
        else if (ch === "N") ptr += 16;
        else if (ch === "Z") ptr += 64;
        else ptr += 1;
      }
      if (fmt.name === "RCOU" && v["C1"] && v["C2"]) {
        lastPwm = Math.round(((v["C1"] || 1500) + (v["C2"] || 1500) + (v["C3"] || 1500) + (v["C4"] || 1500)) / 4);
      }
      if (fmt.name === "GPS" && v["Lat"] && v["Lng"]) {
        const lat = Math.abs(v["Lat"]) > 180 ? v["Lat"] / 1e7 : v["Lat"];
        const lng = Math.abs(v["Lng"]) > 180 ? v["Lng"] / 1e7 : v["Lng"];
        if (lat !== 0 && lng !== 0) {
          const timeSec = Math.round((v["TimeUS"] || points.length * 1e6) / 1e6);
          const dt = v["GWk"] > 1000 && v["GMS"] ? gpsWeekMsToDate(v["GWk"], v["GMS"]) : new Date(Date.now() + timeSec * 1000);
          points.push({
            timeSec,
            timestampStr: dt.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true }),
            lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)),
            alt: Number((v["Alt"] || 0).toFixed(1)), speed: Number((v["Spd"] || 0).toFixed(1)), avgPwm: lastPwm,
          });
        }
      }
    }
    offset += fmt.length;
  }
  return points;
}

function parseGpx(text: string): TelemetryPoint[] {
  const pts: TelemetryPoint[] = [];
  const rx = /<trkpt\s+lat="([^"]+)"\s+lon="([^"]+)"[^>]*>([\s\S]*?)<\/trkpt>/gi;
  let m, i = 0;
  while ((m = rx.exec(text)) !== null) {
    const ele = m[3].match(/<ele>([^<]+)<\/ele>/i);
    const tm = m[3].match(/<time>([^<]+)<\/time>/i);
    const dt = tm ? new Date(tm[1]) : new Date(Date.now() + i * 5000);
    pts.push({
      timeSec: i * 5,
      timestampStr: dt.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true }),
      lat: Number(parseFloat(m[1]).toFixed(6)), lng: Number(parseFloat(m[2]).toFixed(6)),
      alt: ele ? Number(parseFloat(ele[1]).toFixed(1)) : 30, speed: 5, avgPwm: 1550,
    });
    i++;
  }
  return pts;
}

function parseCsv(text: string): TelemetryPoint[] {
  return text.trim().split(/\r?\n/).slice(1).map((line, i) => {
    const c = line.split(",").map((s) => s.trim());
    return {
      timeSec: Number(c[0]) || i * 5, timestampStr: c[1] || "02:00:00 AM",
      lat: parseFloat(c[2]), lng: parseFloat(c[3]), alt: parseFloat(c[4]),
      speed: parseFloat(c[5]), avgPwm: parseFloat(c[6]) || 1550,
    };
  }).filter((p) => !isNaN(p.lat) && !isNaN(p.lng));
}

export async function analyzeDroneLogFile(file: File): Promise<ForensicReport> {
  const buffer = await file.arrayBuffer();
  const sha256Hash = await computeSHA256(buffer);
  const lower = file.name.toLowerCase();
  const points = lower.endsWith(".bin") ? parseArduPilotBin(buffer)
    : lower.endsWith(".gpx") || lower.endsWith(".kml") ? parseGpx(new TextDecoder().decode(buffer))
    : parseCsv(new TextDecoder().decode(buffer));

  if (points.length < 2) throw new Error("ਫਾਈਲ ਵਿੱਚੋਂ ਅਸਲੀ GPS ਡਾਟਾ ਨਹੀਂ ਮਿਲਿਆ।");
  const step = points.length > 500 ? Math.floor(points.length / 300) : 1;
  const sampled = points.filter((_, idx) => idx % step === 0);

  let dropZone: TelemetryPoint | null = null, maxDrop = 0, maxAlt = 0, distKm = 0;
  for (let i = 1; i < sampled.length - 1; i++) {
    const prev = sampled[i - 1], curr = sampled[i];
    if (curr.alt > maxAlt) maxAlt = curr.alt;
    distKm += haversineKm(prev.lat, prev.lng, curr.lat, curr.lng);
    const pwmDrop = prev.avgPwm - curr.avgPwm;
    if (curr.alt >= 5 && curr.avgPwm > 1150 && curr.speed < 2.5 && pwmDrop > 70 && pwmDrop > maxDrop) {
      maxDrop = pwmDrop; dropZone = curr;
    }
  }
  if (sampled.length >= 2) {
    distKm += haversineKm(sampled[sampled.length - 2].lat, sampled[sampled.length - 2].lng, sampled[sampled.length - 1].lat, sampled[sampled.length - 1].lng);
  }
  if (!dropZone && sampled.length > 6) {
    const mid = sampled.slice(Math.floor(sampled.length * 0.25), Math.floor(sampled.length * 0.8));
    dropZone = mid.reduce((minP, p) => (p.speed < minP.speed ? p : minP), mid[0]);
  }
  const launchPoint = sampled[0], capturePoint = sampled[sampled.length - 1], ref = dropZone || capturePoint;
  return {
    fileName: file.name, fileSizeKB: Math.round(file.size / 1024), sha256Hash,
    analysisDate: new Date().toLocaleString("en-IN"), launchPoint, capturePoint, dropZone,
    maxAltitude: Number(maxAlt.toFixed(1)), totalDistanceKm: Number(distKm.toFixed(2)),
    flightDurationSec: Math.max(capturePoint.timeSec - launchPoint.timeSec, sampled.length * 5),
    towerDumpWindow: { start: shiftTimeString(ref.timestampStr, -20), end: shiftTimeString(ref.timestampStr, 30), radiusMeters: 500 },
    trajectory: sampled,
  };
}

export function generateSampleBorderDroneReport(): Promise<ForensicReport> {
  const csv = `timeSec,timestamp,lat,lng,alt,speed,avgPwm
0,02:04:10 AM,31.158200,74.221500,5,0.2,1680
15,02:04:25 AM,31.156500,74.231000,45,11.5,1690
30,02:04:40 AM,31.154100,74.242800,68,14.2,1685
45,02:04:55 AM,31.151800,74.254000,72,13.8,1680
60,02:05:10 AM,31.149200,74.265500,65,12.1,1675
75,02:05:25 AM,31.147600,74.274200,32,3.4,1660
90,02:05:40 AM,31.147150,74.276800,18,0.4,1490
105,02:05:55 AM,31.146900,74.277100,22,1.1,1485
120,02:06:10 AM,31.145200,74.281500,48,9.8,1500
135,02:06:25 AM,31.143800,74.286000,35,6.2,1495
150,02:06:40 AM,31.142900,74.289200,12,1.5,1470
165,02:06:55 AM,31.142500,74.290100,0,0.0,1000`;
  return analyzeDroneLogFile(new File([new Blob([csv], { type: "text/csv" })], "CAPTURED_DRONE_04_JALALABAD_SECTOR.CSV", { type: "text/csv" }));
}
