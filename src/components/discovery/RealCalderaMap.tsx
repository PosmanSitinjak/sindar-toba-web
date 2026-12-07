"use client";

import React, { useEffect, useRef, useState } from "react";
import type { GeositeItem } from "./CalderaMapModal";
import { ZoomIn, ZoomOut, RotateCcw, Layers, MapPin } from "lucide-react";
import "leaflet/dist/leaflet.css";

interface RealCalderaMapProps {
  geosites: GeositeItem[];
  selectedGeosite: GeositeItem | null;
  onSelectGeosite: (site: GeositeItem) => void;
}

const TOPO_TILE_URL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}";
const TOPO_ATTRIBUTION =
  "Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ, USGS, NPS";

const SATELLITE_TILE_URL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
const SATELLITE_ATTRIBUTION =
  "Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics";

const OSM_FALLBACK_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

const CATEGORY_STYLES: Record<
  GeositeItem["category"],
  { dot: string; border: string }
> = {
  "Geosite Alam": { dot: "#059669", border: "#6ee7b7" },
  "Warisan Budaya": { dot: "#d97706", border: "#fcd34d" },
  "Kriya & Tenun": { dot: "#e11d48", border: "#fda4af" },
  "Kuliner & Kopi": { dot: "#ea580c", border: "#fdba74" },
};

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export default function RealCalderaMap({
  geosites,
  selectedGeosite,
  onSelectGeosite,
}: RealCalderaMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markersLayerRef = useRef<any>(null);
  const tileLayerRef = useRef<any>(null);
  const fallbackAppliedRef = useRef(false);
  const [mapType, setMapType] = useState<"topo" | "satellite">("topo");
  const [isMapReady, setIsMapReady] = useState(false);

  const attachBaseLayer = (L: any, map: any, type: "topo" | "satellite") => {
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }
    fallbackAppliedRef.current = false;

    const url = type === "satellite" ? SATELLITE_TILE_URL : TOPO_TILE_URL;
    const attribution =
      type === "satellite" ? SATELLITE_ATTRIBUTION : TOPO_ATTRIBUTION;

    const layer = L.tileLayer(url, {
      attribution,
      maxZoom: 18,
    });

    // Fallback ke OpenStreetMap bila server tile utama gagal memuat
    layer.on("tileerror", () => {
      if (type === "topo" && !fallbackAppliedRef.current && mapInstanceRef.current) {
        fallbackAppliedRef.current = true;
        if (tileLayerRef.current) {
          mapInstanceRef.current.removeLayer(tileLayerRef.current);
        }
        const osm = L.tileLayer(OSM_FALLBACK_URL, {
          attribution: OSM_ATTRIBUTION,
          maxZoom: 19,
        });
        osm.addTo(mapInstanceRef.current);
        tileLayerRef.current = osm;
      }
    });

    layer.addTo(map);
    tileLayerRef.current = layer;
  };

  // Initialize Leaflet map
  useEffect(() => {
    if (typeof window === "undefined" || !mapContainerRef.current) return;

    let isMounted = true;
    let resizeObserver: ResizeObserver | null = null;

    import("leaflet").then((L) => {
      if (!isMounted || !mapContainerRef.current) return;

      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }

      const tobaCenter: [number, number] = [2.58, 98.78];
      const map = L.map(mapContainerRef.current, {
        center: tobaCenter,
        zoom: 10,
        minZoom: 8,
        maxZoom: 18,
        zoomControl: false,
      });

      attachBaseLayer(L, map, "topo");

      const markersGroup = L.layerGroup().addTo(map);
      markersLayerRef.current = markersGroup;
      mapInstanceRef.current = map;
      setIsMapReady(true);

      setTimeout(() => {
        mapInstanceRef.current?.invalidateSize();
      }, 250);

      if (typeof ResizeObserver !== "undefined" && mapContainerRef.current) {
        resizeObserver = new ResizeObserver(() => {
          mapInstanceRef.current?.invalidateSize();
        });
        resizeObserver.observe(mapContainerRef.current);
      }
    });

    return () => {
      isMounted = false;
      resizeObserver?.disconnect();
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  const toggleMapType = (type: "topo" | "satellite") => {
    if (!mapInstanceRef.current || type === mapType) return;
    import("leaflet").then((L) => {
      if (!mapInstanceRef.current) return;
      attachBaseLayer(L, mapInstanceRef.current, type);
      setMapType(type);
    });
  };

  // Render crisp non-overlapping pins
  useEffect(() => {
    if (!isMapReady || !mapInstanceRef.current || !markersLayerRef.current) return;

    import("leaflet").then((L) => {
      const markersGroup = markersLayerRef.current;
      markersGroup.clearLayers();

      geosites.forEach((site, idx) => {
        const isSelected = selectedGeosite?.id === site.id;
        const style = CATEGORY_STYLES[site.category] || {
          dot: "#1a3a34",
          border: "#c29d59",
        };
        const shortLabel = escapeHtml(site.shortName || site.name);
        const pinNumber = site.unescoNumber ? String(Number(site.unescoNumber)) : String(idx + 1);

        const icon = isSelected
          ? L.divIcon({
              className: "custom-caldera-pin",
              html: `
                <div style="position:relative;transform:translate(-50%,-100%);cursor:pointer;">
                  <div style="
                    background:#c29d59;
                    color:#122421;
                    border:2.5px solid #ffffff;
                    border-radius:9999px;
                    padding:5px 11px;
                    font-family:ui-sans-serif,system-ui,sans-serif;
                    font-size:11.5px;
                    font-weight:800;
                    display:inline-flex;
                    align-items:center;
                    gap:6px;
                    box-shadow:0 8px 20px rgba(0,0,0,0.45);
                    white-space:nowrap;
                  ">
                    <span style="width:8px;height:8px;border-radius:9999px;background:#122421;display:inline-block;"></span>
                    <span>${shortLabel}</span>
                  </div>
                  <div style="
                    position:absolute;
                    left:50%;
                    bottom:-6px;
                    transform:translateX(-50%);
                    width:0;
                    height:0;
                    border-left:6px solid transparent;
                    border-right:6px solid transparent;
                    border-top:7px solid #ffffff;
                  "></div>
                </div>
              `,
              iconSize: [24, 24],
              iconAnchor: [12, 24],
              popupAnchor: [0, -28],
            })
          : L.divIcon({
              className: "custom-caldera-pin",
              html: `
                <div style="
                  width:28px;
                  height:28px;
                  border-radius:9999px;
                  background:${style.dot};
                  border:2.5px solid #ffffff;
                  box-shadow:0 4px 12px rgba(0,0,0,0.4), 0 0 0 1px ${style.border};
                  color:#ffffff;
                  font-family:ui-sans-serif,system-ui,sans-serif;
                  font-size:10.5px;
                  font-weight:800;
                  display:flex;
                  align-items:center;
                  justify-content:center;
                  cursor:pointer;
                  transition:transform 0.15s ease;
                ">${pinNumber}</div>
              `,
              iconSize: [28, 28],
              iconAnchor: [14, 14],
              popupAnchor: [0, -16],
            });

        const marker = L.marker([site.lat, site.lng], {
          icon,
          zIndexOffset: isSelected ? 1000 : 10,
        });

        if (!isSelected) {
          marker.bindTooltip(
            `<div style="font-weight:700;font-size:11.5px;color:#1a3a34;">${escapeHtml(
              site.name
            )}</div><div style="font-size:10px;color:#575e5b;">${escapeHtml(
              site.regency
            )} &bull; ${escapeHtml(site.ticketPrice)}</div>`,
            {
              direction: "top",
              offset: [0, -14],
              opacity: 0.98,
            }
          );
        }

        const popupContent = `
          <div style="font-family:sans-serif;min-width:190px;padding:3px;">
            <div style="display:flex;align-items:center;gap:6px;margin-bottom:4px;">
              <span style="font-size:9px;font-weight:700;text-transform:uppercase;background:#1a3a34;color:#c29d59;padding:2px 6px;border-radius:4px;">
                ${escapeHtml(site.category)}
              </span>
              ${
                site.unescoNumber
                  ? `<span style="font-size:9.5px;color:#575e5b;font-weight:600;">UNESCO #${escapeHtml(
                      site.unescoNumber
                    )}</span>`
                  : ""
              }
            </div>
            <strong style="display:block;font-size:13px;color:#1a3a34;line-height:1.3;margin-bottom:3px;">
              ${escapeHtml(site.name)}
            </strong>
            <span style="display:block;font-size:11px;color:#575e5b;margin-bottom:6px;">
              ${escapeHtml(site.subregion)}
            </span>
            <div style="font-size:11px;color:#1a3a34;font-weight:700;">
              ★ ${site.rating} (${site.reviews} ulasan) &bull; ${escapeHtml(site.ticketPrice)}
            </div>
          </div>
        `;

        marker.bindPopup(popupContent);
        marker.on("click", () => {
          onSelectGeosite(site);
          mapInstanceRef.current?.flyTo([site.lat, site.lng], 12, { duration: 0.7 });
        });

        markersGroup.addLayer(marker);
      });
    });
  }, [geosites, selectedGeosite, isMapReady, onSelectGeosite]);

  useEffect(() => {
    if (!selectedGeosite || !mapInstanceRef.current) return;
    mapInstanceRef.current.flyTo([selectedGeosite.lat, selectedGeosite.lng], 11.5, {
      duration: 0.85,
    });
  }, [selectedGeosite]);

  const handleZoomIn = () => {
    mapInstanceRef.current?.zoomIn();
  };

  const handleZoomOut = () => {
    mapInstanceRef.current?.zoomOut();
  };

  const handleReset = () => {
    mapInstanceRef.current?.flyTo([2.58, 98.78], 10, { duration: 0.85 });
  };

  return (
    <div className="relative w-full h-full bg-[#122421] overflow-hidden">
      <div ref={mapContainerRef} className="w-full h-full z-0" />

      <style jsx global>{`
        .custom-caldera-pin {
          background: transparent !important;
          border: none !important;
        }
        .leaflet-popup-content-wrapper {
          background: #faf8f5 !important;
          color: #1a3a34 !important;
          border-radius: 14px !important;
          border: 1px solid rgba(194, 157, 89, 0.45) !important;
          box-shadow: 0 12px 30px rgba(0, 0, 0, 0.35) !important;
          padding: 4px !important;
        }
        .leaflet-popup-tip {
          background: #faf8f5 !important;
        }
        .leaflet-tooltip {
          background: #faf8f5 !important;
          border: 1px solid rgba(194, 157, 89, 0.5) !important;
          border-radius: 10px !important;
          padding: 6px 10px !important;
          box-shadow: 0 8px 20px rgba(0, 0, 0, 0.25) !important;
        }
        .leaflet-container {
          font-family: inherit !important;
        }
      `}</style>

      {/* Top Left Toolbar */}
      <div className="absolute top-3 left-3 z-20 flex flex-col gap-2">
        <div className="bg-[#1a3a34]/95 backdrop-blur-md border border-[#c29d59]/40 p-1 rounded-xl shadow-xl inline-flex items-center text-[11px] font-semibold text-white">
          <button
            type="button"
            onClick={() => toggleMapType("topo")}
            className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap ${
              mapType === "topo"
                ? "bg-[#c29d59] text-[#1a3a34] shadow-sm"
                : "text-white/80 hover:text-white"
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>Peta Wisata</span>
          </button>
          <button
            type="button"
            onClick={() => toggleMapType("satellite")}
            className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap ${
              mapType === "satellite"
                ? "bg-[#c29d59] text-[#1a3a34] shadow-sm"
                : "text-white/80 hover:text-white"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Citra Satelit</span>
          </button>
        </div>

        <div className="bg-[#1a3a34]/95 backdrop-blur-md border border-[#c29d59]/40 p-1 rounded-xl shadow-xl flex flex-col gap-1 text-white w-9 items-center">
          <button
            type="button"
            onClick={handleZoomIn}
            className="w-7 h-7 rounded-lg hover:bg-white/10 flex items-center justify-center transition-colors text-white"
            title="Perbesar Peta"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleZoomOut}
            className="w-7 h-7 rounded-lg hover:bg-white/10 flex items-center justify-center transition-colors text-white"
            title="Perkecil Peta"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <div className="w-5 h-[1px] bg-white/20 my-0.5" />
          <button
            type="button"
            onClick={handleReset}
            className="w-7 h-7 rounded-lg hover:bg-white/10 flex items-center justify-center transition-colors text-[#c29d59]"
            title="Pusatkan Danau Toba"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Bottom Left Legend */}
      <div className="hidden sm:flex flex-wrap absolute bottom-3 left-3 z-20 bg-[#1a3a34]/95 backdrop-blur-md border border-white/15 px-3 py-2 rounded-xl text-[10.5px] items-center gap-3 text-white/90 shadow-xl max-w-[calc(100%-1.5rem)]">
        <span className="font-semibold text-[#c29d59] uppercase tracking-wider">
          Legenda:
        </span>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
          <span>Geosite Alam</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
          <span>Warisan Budaya</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
          <span>Kriya &amp; Tenun</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-orange-500 inline-block" />
          <span>Kuliner &amp; Kopi</span>
        </div>
      </div>
    </div>
  );
}
