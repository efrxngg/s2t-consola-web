import "leaflet/dist/leaflet.css";
import { useEffect } from "react";
import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import { cn } from "@/lib/utils";
import type { PropsMapa } from "./index";

// Sin puntos, el mapa muestra Ecuador y sus vecinos.
const CENTRO_INICIAL: [number, number] = [-1.5, -78.5];
const RADIO = { origen: 9, destino: 9, elegido: 9, parada: 6, frontera: 7 } as const;

/** Encuadra los puntos y el recorrido; con uno solo se acerca a nivel de ciudad. */
function Encuadre({ puntos, recorrido }: Pick<PropsMapa, "puntos" | "recorrido">) {
  const mapa = useMap();
  const claves = JSON.stringify([puntos.map((p) => [p.latitud, p.longitud]), recorrido]);
  // Se vuelve a encuadrar solo cuando cambian las coordenadas (claves), no en cada render.
  useEffect(() => {
    const coords: [number, number][] = [
      ...puntos.map((p) => [p.latitud, p.longitud] as [number, number]),
      ...(recorrido ?? []),
    ];
    if (coords.length === 1 && coords[0]) mapa.setView(coords[0], Math.max(mapa.getZoom(), 11));
    else if (coords.length > 1) mapa.fitBounds(coords, { padding: [36, 36], maxZoom: 12 });
  }, [claves, mapa]);
  // Dentro de un diálogo el tamaño final llega después de montar: se vuelve a medir.
  useEffect(() => {
    const t = setTimeout(() => mapa.invalidateSize(), 150);
    return () => clearTimeout(t);
  }, [mapa]);
  return null;
}

function Clics({ alElegir }: { alElegir: (latitud: number, longitud: number) => void }) {
  useMapEvents({ click: (e) => alElegir(e.latlng.lat, e.latlng.lng) });
  return null;
}

/** Mapa de OpenStreetMap con Leaflet. Se carga diferido desde ./index (MapaDiferido). */
export default function Mapa({ puntos, recorrido, alElegir, etiqueta, className }: PropsMapa) {
  return (
    <MapContainer
      center={CENTRO_INICIAL}
      zoom={6}
      scrollWheelZoom
      className={cn("h-80 w-full rounded-md border", alElegir && "cursor-crosshair", className)}
      aria-label={etiqueta}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />
      {recorrido && recorrido.length > 1 && (
        <Polyline positions={recorrido} pathOptions={{ className: "mapa-recorrido", weight: 3 }} />
      )}
      {puntos.map((p) => (
        <CircleMarker
          key={p.id}
          center={[p.latitud, p.longitud]}
          radius={RADIO[p.tipo]}
          pathOptions={{ className: `mapa-punto mapa-${p.tipo}`, weight: 2, fillOpacity: 1 }}
        >
          <Tooltip direction="top" offset={[0, -8]} permanent={p.tipo !== "parada"}>
            {p.etiqueta}
          </Tooltip>
        </CircleMarker>
      ))}
      <Encuadre puntos={puntos} recorrido={recorrido} />
      {alElegir && <Clics alElegir={alElegir} />}
    </MapContainer>
  );
}
