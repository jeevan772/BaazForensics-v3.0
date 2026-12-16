import OfflineMapBar from "@/components/OfflineMapBar";
"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import {
  ShieldAlert, Upload, FileCheck2, MapPin, Radio, Printer,
  Cpu, Crosshair, AlertTriangle, Compass, Database, Lock, Clock
} from "lucide-react";
import { analyzeDroneLogFile, generateSampleBorderDroneReport, ForensicReport } from "@/lib/forensicEngine";
import { getSavedCases, saveCaseAndFindGangMatch, SavedCase, GangMatchResult } from "@/lib/caseDatabase";
import FieldCompass from "@/components/FieldCompass";
import TelemetryChart from "@/components/TelemetryChart";

const ForensicMap = dynamic(() => import("@/components/ForensicMap"), { ssr: false });

export default function BaazForensicsDashboard() {
  const [locked, setLocked] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [report, setReport] = useState<ForensicReport | null>(null);
  const [cases, setCases] = useState<SavedCase[]>([]);
  const [gangMatch, setGangMatch] = useState<GangMatchResult | null>(null);
  const [showCompass, setShowCompass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setCases(getSavedCases());
  }, []);

  const processReport = (res: ForensicReport) => {
    setReport(res);
    const { cases: updatedCases, match } = saveCaseAndFindGangMatch(res);
    setCases(updatedCases);
    setGangMatch(match);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setError(null);
    try {
      processReport(await analyzeDroneLogFile(file));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "ਫਾਈਲ ਪੜ੍ਹਨ ਵਿੱਚ ਗਲਤੀ ਆਈ।");
    } finally {
      setLoading(false);
    }
  };

  const handleLoadSample = async () => {
    setLoading(true);
    setError(null);
    processReport(await generateSampleBorderDroneReport());
    setLoading(false);
  };

  if (locked) {
    return (
      <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 max-w-sm w-full text-center space-y-4">
          <Lock className="w-10 h-10 text-amber-400 mx-auto" />
          <h2 className="text-lg font-bold">BaazForensics ਸੁਰੱਖਿਆ ਲਾਕ</h2>
          <p className="text-xs text-slate-400">ਅਨਲਾਕ ਕਰਨ ਲਈ ਅਧਿਕਾਰਤ PIN ਦਰਜ ਕਰੋ (ਡਿਫਾਲਟ: 2027)</p>
          <input
            type="password"
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            placeholder="PIN ਦਰਜ ਕਰੋ"
            className="w-full bg-slate-950 border border-slate-700 rounded-lg px-4 py-2 text-center font-mono text-lg"
          />
          <button
            onClick={() => {
              if (pinInput === "2027") {
                setLocked(false);
                setPinInput("");
              } else {
                alert("ਗਲਤ PIN! ਸਹੀ PIN: 2027");
              }
            }}
            className="w-full py-2.5 rounded-lg bg-amber-500 text-slate-950 font-bold text-sm cursor-pointer"
          >
            ਅਨਲਾਕ ਕਰੋ
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-8 print:bg-white print:text-black">
      <div className="max-w-6xl mx-auto space-y-6">
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-5">
          <div>
            <div className="flex items-center gap-2 text-amber-400 font-semibold text-sm uppercase">
              <ShieldAlert className="w-5 h-5" />
              <span>BaazForensics v3.0 • Defense-Grade Drone Forensics</span>
            </div>
            <h1 className="text-2xl font-bold mt-1">ਬਾਜ਼-ਫੋਰੈਂਸਿਕਸ — ਹਾਈਬ੍ਰਿਡ ਨਕਸ਼ਾ, ਰੀਪਲੇਅ ਅਤੇ AI ਜਾਂਚ</h1>
          </div>
          <div className="flex flex-wrap gap-2 print:hidden">
            <button onClick={handleLoadSample} className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-medium cursor-pointer">
              ਸੈਂਪਲ ਬਾਰਡਰ ਲੌਗ (Demo)
            </button>
            <label className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-4 h-4" />
              <span>ਲੌਗ ਅਪਲੋਡ (.BIN / .CSV)</span>
              <input type="file" accept=".bin,.csv,.txt" onChange={handleFileUpload} className="hidden" />
            </label>
            <button onClick={() => setLocked(true)} className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 text-xs flex items-center gap-1 cursor-pointer">
              <Lock className="w-3.5 h-3.5" />
              <span>ਲਾਕ</span>
            </button>
          </div>
        </header>

        {loading && <div className="p-8 text-center bg-slate-900 rounded-xl"><Cpu className="w-8 h-8 text-amber-400 animate-spin mx-auto mb-2" />ਡੀਕੋਡ ਹੋ ਰਿਹਾ ਹੈ...</div>}
        {error && <div className="p-4 bg-red-950/60 border border-red-700 text-red-200 rounded-xl">{error}</div>}

        {gangMatch && (
          <div className="bg-red-950/70 border-2 border-red-500 rounded-xl p-4 flex items-start gap-3">
            <AlertTriangle className="w-7 h-7 text-red-400 shrink-0 mt-0.5" />
            <div>
              <div className="text-red-300 font-bold text-sm uppercase">⚠️ AI ਗਿਰੋਹ ਮਿਲਾਨ ਅਲਰਟ (Launchpad Match!)</div>
              <p className="text-sm text-red-100 mt-1">
                ਇਸ ਡਰੋਨ ਦਾ Take-off ਪੁਆਇੰਟ ਪੁਰਾਣੇ ਕੇਸ <b>{gangMatch.matchedCase.id}</b> ({gangMatch.matchedCase.fileName}) ਦੇ ਲਾਂਚ-ਪੈਡ ਤੋਂ ਸਿਰਫ਼ <b>{gangMatch.distanceMeters} ਮੀਟਰ</b> ਦੂਰ ਹੈ।
              </p>
            </div>
          </div>
        )}

        {!report && !loading && (
          <div className="p-10 text-center bg-slate-900/60 border border-dashed border-slate-700 rounded-2xl space-y-3">
            <Crosshair className="w-12 h-12 text-amber-400 mx-auto" />
            <h2 className="text-xl font-semibold">ਜਾਂਚ ਸ਼ੁਰੂ ਕਰਨ ਲਈ ਡਰੋਨ ਦੀ ਲੌਗ ਫਾਈਲ ਚੁਣੋ</h2>
            <p className="text-slate-400 text-sm">ਉੱਪਰ ਦਿੱਤੇ "ਸੈਂਪਲ ਬਾਰਡਰ ਲੌਗ (Demo)" ਬਟਨ 'ਤੇ ਕਲਿੱਕ ਕਰਕੇ ਹਾਈਬ੍ਰਿਡ ਨਕਸ਼ਾ ਅਤੇ ਰੀਪਲੇਅ ਦੇਖੋ।</p>
          </div>
        )}

        {report && (
          <div className="space-y-6">
            {/* SHA-256 + Actions */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col md:flex-row justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-emerald-400 text-sm font-semibold">
                  <FileCheck2 className="w-4 h-4" />
                  <span>SHA-256 Digital Fingerprint</span>
                </div>
                <p className="font-mono text-xs text-slate-300 break-all mt-1">{report.sha256Hash}</p>
              </div>
              <div className="flex flex-wrap gap-2 print:hidden">
                {report.dropZone && (
                  <button onClick={() => setShowCompass(true)} className="px-3.5 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                    <Compass className="w-4 h-4" />
                    <span>ਪੈਦਲ ਨੈਵੀਗੇਸ਼ਨ (Compass)</span>
                  </button>
                )}
                <button onClick={() => window.print()} className="px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
                  <Printer className="w-4 h-4" />
                  <span>PDF ਰਿਪੋਰਟ</span>
                </button>
              </div>
            </div>

            {/* Map + Event Timeline */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-xl p-4">
                <OfflineMapBar />
            <ForensicMap report={report} />
              </div>

              {/* Chronological Event Timeline ("ਕਿੱਥੇ ਕੀ ਹੋਇਆ") */}
              <div className="space-y-4">
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
                  <div className="flex items-center gap-2 text-amber-400 font-semibold text-sm">
                    <Clock className="w-4 h-4" />
                    <span>ਘਟਨਾ-ਸਾਰਣੀ (ਕਿੱਥੇ ਕੀ ਹੋਇਆ)</span>
                  </div>
                  <ol className="relative border-l border-slate-700 ml-2 space-y-4 text-xs">
                    <li className="pl-4">
                      <span className="absolute -left-1.5 w-3 h-3 rounded-full bg-emerald-500"></span>
                      <div className="font-bold text-emerald-400">1. ਉਡਾਣ ਭਰੀ (Take-off)</div>
                      <div className="text-slate-300 font-mono">{report.launchPoint.lat}, {report.launchPoint.lng}</div>
                      <div className="text-slate-400">ਸਮਾਂ: {report.launchPoint.timestampStr} • ਉਚਾਈ: {report.launchPoint.alt}m</div>
                    </li>
                    {report.dropZone && (
                      <li className="pl-4">
                        <span className="absolute -left-1.5 w-3 h-3 rounded-full bg-red-500"></span>
                        <div className="font-bold text-red-400">2. ਪੈਕੇਟ ਸੁੱਟਿਆ (Payload Drop)</div>
                        <div className="text-slate-300 font-mono">{report.dropZone.lat}, {report.dropZone.lng}</div>
                        <div className="text-slate-400">ਸਮਾਂ: {report.dropZone.timestampStr} • PWM ਡਰਾਪ: {report.dropZone.avgPwm}</div>
                      </li>
                    )}
                    <li className="pl-4">
                      <span className="absolute -left-1.5 w-3 h-3 rounded-full bg-amber-400"></span>
                      <div className="font-bold text-amber-400">3. ਫੜਿਆ ਗਿਆ / ਉਤਰਿਆ (Capture)</div>
                      <div className="text-slate-300 font-mono">{report.capturePoint.lat}, {report.capturePoint.lng}</div>
                      <div className="text-slate-400">ਸਮਾਂ: {report.capturePoint.timestampStr} • ਕੁੱਲ ਦੂਰੀ: {report.totalDistanceKm} km</div>
                    </li>
                  </ol>
                </div>

                {/* Tower Dump Helper */}
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2">
                  <div className="flex items-center gap-2 text-sky-400 font-semibold text-sm">
                    <Radio className="w-4 h-4" />
                    <span>Tower Dump (ਪੁਲਿਸ ਜਾਂਚ)</span>
                  </div>
                  <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 space-y-1.5 text-xs">
                    <div><b>GPS:</b> <span className="font-mono text-amber-300">{report.dropZone ? `${report.dropZone.lat}, ${report.dropZone.lng}` : `${report.capturePoint.lat}, ${report.capturePoint.lng}`}</span></div>
                    <div><b>ਘੇਰਾ:</b> {report.towerDumpWindow.radiusMeters} ਮੀਟਰ</div>
                    <div><b>ਸਮਾਂ:</b> <span className="font-mono text-sky-300">{report.towerDumpWindow.start} ਤੋਂ {report.towerDumpWindow.end}</span></div>
                  </div>
                </div>
              </div>
            </div>

            {/* PWM & Altitude Telemetry Graph */}
            <TelemetryChart report={report} />
          </div>
        )}

        {/* Saved Case History */}
        <section className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-slate-200 font-semibold text-sm">
            <Database className="w-4 h-4 text-amber-400" />
            <span>ਔਫਲਾਈਨ ਕੇਸ ਡਾਟਾਬੇਸ ({cases.length} ਰਿਕਾਰਡ)</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2 pr-3">Case ID</th>
                  <th className="py-2 pr-3">ਫਾਈਲ ਨਾਮ</th>
                  <th className="py-2 pr-3">Launch GPS</th>
                  <th className="py-2">Drop Zone GPS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {cases.map((c) => (
                  <tr key={c.id + c.sha256}>
                    <td className="py-2 pr-3 font-mono text-amber-300">{c.id}</td>
                    <td className="py-2 pr-3">{c.fileName}</td>
                    <td className="py-2 pr-3 font-mono text-emerald-400">{c.launchLat}, {c.launchLng}</td>
                    <td className="py-2 font-mono text-red-300">{c.dropLat ? `${c.dropLat}, ${c.dropLng}` : "N/A"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {showCompass && report?.dropZone && (
        <FieldCompass
          targetLat={report.dropZone.lat}
          targetLng={report.dropZone.lng}
          onClose={() => setShowCompass(false)}
        />
      )}
    </main>
  );
}
