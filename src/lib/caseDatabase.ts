import { ForensicReport } from "./forensicEngine";

export interface SavedCase {
  id: string;
  fileName: string;
  date: string;
  launchLat: number;
  launchLng: number;
  dropLat: number | null;
  dropLng: number | null;
  sha256: string;
}

export interface GangMatchResult {
  matchedCase: SavedCase;
  distanceMeters: number;
}

const STORAGE_KEY = "baaz_forensics_cases_v1";

function distanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return Math.round(R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))));
}

export function getSavedCases(): SavedCase[] {
  if (typeof window === "undefined") return [];
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as SavedCase[];
  } catch {
    return [];
  }
}

export function deleteSavedCase(sha256: string): SavedCase[] {
  const updated = getSavedCases().filter((c) => c.sha256 !== sha256);
  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  }
  return updated;
}

export function saveCaseAndFindGangMatch(report: ForensicReport): {
  cases: SavedCase[];
  match: GangMatchResult | null;
} {
  const existing = getSavedCases();
  let bestMatch: GangMatchResult | null = null;

  for (const c of existing) {
    if (c.sha256 === report.sha256Hash) continue;
    const dist = distanceMeters(report.launchPoint.lat, report.launchPoint.lng, c.launchLat, c.launchLng);
    if (dist <= 1500 && (!bestMatch || dist < bestMatch.distanceMeters)) {
      bestMatch = { matchedCase: c, distanceMeters: dist };
    }
  }

  const alreadyExists = existing.some((c) => c.sha256 === report.sha256Hash);
  let updated = existing;

  if (!alreadyExists) {
    const newCase: SavedCase = {
      id: `CASE-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`,
      fileName: report.fileName,
      date: report.analysisDate,
      launchLat: report.launchPoint.lat,
      launchLng: report.launchPoint.lng,
      dropLat: report.dropZone ? report.dropZone.lat : null,
      dropLng: report.dropZone ? report.dropZone.lng : null,
      sha256: report.sha256Hash,
    };
    updated = [newCase, ...existing];
    if (typeof window !== "undefined") {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    }
  }

  return { cases: updated, match: bestMatch };
}
