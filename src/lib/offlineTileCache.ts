import L from "leaflet";

const DB_NAME = "baaz_offline_tiles_db";
const STORE_NAME = "tiles";
const DB_VERSION = 1;

function openTileDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getTileBlob(url: string): Promise<Blob | null> {
  try {
    const db = await openTileDB();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(url);
      req.onsuccess = () => resolve((req.result as Blob) || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function saveTileBlob(url: string, blob: Blob): Promise<void> {
  try {
    const db = await openTileDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(blob, url);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore storage quota errors
  }
}

export async function getCachedTileCount(): Promise<number> {
  try {
    const db = await openTileDB();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).count();
      req.onsuccess = () => resolve(req.result || 0);
      req.onerror = () => resolve(0);
    });
  } catch {
    return 0;
  }
}

export async function loadTileWithCache(url: string): Promise<string> {
  const cached = await getTileBlob(url);
  if (cached) {
    return URL.createObjectURL(cached);
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Tile fetch failed: ${res.status}`);
  const blob = await res.blob();
  await saveTileBlob(url, blob);
  return URL.createObjectURL(blob);
}

export function createCachedTileLayer(
  urlTemplate: string,
  options?: L.TileLayerOptions
): L.TileLayer {
  const CachedLayer = L.TileLayer.extend({
    createTile: function (coords: L.Coords, done: L.DoneCallback) {
      const tile = document.createElement("img");
      tile.alt = "";
      tile.setAttribute("role", "presentation");
      const url = (this as L.TileLayer).getTileUrl(coords);
      loadTileWithCache(url)
        .then((objUrl) => {
          tile.src = objUrl;
          done(undefined, tile);
        })
        .catch((err: Error) => {
          done(err, tile);
        });
      return tile;
    },
  });
  return new (CachedLayer as unknown as {
    new (u: string, o?: L.TileLayerOptions): L.TileLayer;
  })(urlTemplate, options);
}

function latLngToTile(lat: number, lng: number, zoom: number) {
  const x = Math.floor(((lng + 180) / 360) * Math.pow(2, zoom));
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) *
      Math.pow(2, zoom)
  );
  return { x, y };
}

export async function precacheBorderSector(
  lat: number,
  lng: number,
  onProgress: (percent: number) => void
): Promise<number> {
  const urls: string[] = [];
  const zooms = [12, 13, 14, 15];

  for (const z of zooms) {
    const center = latLngToTile(lat, lng, z);
    const radius = z <= 13 ? 2 : 3;
    for (let dx = -radius; dx <= radius; dx++) {
      for (let dy = -radius; dy <= radius; dy++) {
        const x = center.x + dx;
        const y = center.y + dy;
        urls.push(
          `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`
        );
        urls.push(`https://a.tile.openstreetmap.org/${z}/${x}/${y}.png`);
      }
    }
  }

  let completed = 0;
  for (const url of urls) {
    const existing = await getTileBlob(url);
    if (!existing) {
      try {
        const res = await fetch(url);
        if (res.ok) {
          const blob = await res.blob();
          await saveTileBlob(url, blob);
        }
      } catch {
        // Skip failed tile and continue
      }
    }
    completed++;
    onProgress(Math.round((completed / urls.length) * 100));
  }

  return await getCachedTileCount();
}
