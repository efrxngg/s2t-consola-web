import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect } from "react";
import { CircleMarker, MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import { cn } from "@/lib/utils";
import type { PropsMapa, PuntoMapa } from "./index";

// Sin puntos, el mapa muestra Ecuador y sus vecinos.
const CENTRO_INICIAL: [number, number] = [-1.5, -78.5];
const RADIO = { origen: 9, destino: 9, elegido: 9, parada: 6, frontera: 7 } as const;

/** Encuadra los puntos y el recorrido; con uno solo se acerca a nivel de ciudad. */
function Encuadre({ puntos: todos, recorrido }: Pick<PropsMapa, "puntos" | "recorrido">) {
  const mapa = useMap();
  const puntos = todos.filter((p) => !p.sinEncuadre);
  const claves = JSON.stringify([puntos.map((p) => [p.latitud, p.longitud]), recorrido]);
  // Se vuelve a encuadrar solo cuando cambian las coordenadas (claves), no en cada render.
  useEffect(() => {
    const coords: [number, number][] = [
      ...puntos.map((p) => [p.latitud, p.longitud] as [number, number]),
      ...(recorrido ?? []),
    ];
    if (coords.length === 1 && coords[0]) mapa.setView(coords[0], Math.max(mapa.getZoom(), 11));
    else if (coords.length > 1) mapa.fitBounds(coords, { padding: [48, 48], maxZoom: 12 });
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

/**
 * Marcador del recorrido: pin «O» de origen, pin «D» de destino y círculo numerado para
 * cada parada (ámbar si es paso de frontera). Letra o número además del color.
 */
function iconoRecorrido(p: PuntoMapa) {
  const pin = p.tipo === "origen" || p.tipo === "destino";
  const texto = p.tipo === "origen" ? "O" : p.tipo === "destino" ? "D" : String(p.orden ?? "");
  return L.divIcon({
    className: "",
    html: `<span class="mapa-marca mapa-marca-${p.tipo}"><span class="mapa-marca-texto">${texto}</span></span>`,
    iconSize: pin ? [28, 36] : [22, 22],
    iconAnchor: pin ? [14, 34] : [11, 11],
    tooltipAnchor: pin ? [0, -30] : [0, -10],
  });
}

const DEL_RECORRIDO = new Set(["origen", "destino", "parada", "frontera"]);

/** Mapa de OpenStreetMap con Leaflet. Se carga diferido desde ./index (MapaDiferido). */
export default function Mapa({ puntos, recorrido, alElegir, alElegirPunto, leyenda, etiqueta, className }: PropsMapa) {
  return (
    // MapContainer solo reenvía className, id y style: la etiqueta accesible va en el contenedor (section con nombre = región).
    <section aria-label={etiqueta} className={cn("relative h-80 w-full", className)}>
      <MapContainer
        center={CENTRO_INICIAL}
        zoom={6}
        scrollWheelZoom
        className={cn("size-full rounded-md border", alElegir && "cursor-crosshair")}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />
        {recorrido && recorrido.length > 1 && (
          <Polyline positions={recorrido} pathOptions={{ className: "mapa-recorrido", weight: 3 }} />
        )}
        {puntos.map((p) => {
          const fija = p.etiquetaFija ?? p.tipo !== "parada";
          // Para elegir del catálogo van círculos simples; el recorrido usa marcadores con letra o número.
          if (!alElegirPunto && DEL_RECORRIDO.has(p.tipo)) {
            return (
              <Marker key={p.id} position={[p.latitud, p.longitud]} icon={iconoRecorrido(p)} keyboard={false}>
                <Tooltip direction="top" permanent={fija}>
                  {p.etiqueta}
                </Tooltip>
              </Marker>
            );
          }
          return (
            <CircleMarker
              // Leaflet no cambia un rótulo ya creado de fijo a flotante: se vuelve a crear.
              key={`${p.id}-${fija}`}
              center={[p.latitud, p.longitud]}
              radius={RADIO[p.tipo]}
              pathOptions={{
                className: cn("mapa-punto", `mapa-${p.tipo}`, alElegirPunto && "mapa-elegible"),
                weight: 2,
                fillOpacity: 1,
                bubblingMouseEvents: !alElegirPunto,
              }}
              eventHandlers={alElegirPunto ? { click: () => alElegirPunto(p.id) } : undefined}
            >
              <Tooltip direction="top" offset={[0, -8]} permanent={fija}>
                {p.etiqueta}
              </Tooltip>
            </CircleMarker>
          );
        })}
        <Encuadre puntos={puntos} recorrido={recorrido} />
        {alElegir && <Clics alElegir={alElegir} />}
      </MapContainer>
      {leyenda && <Leyenda puntos={puntos} />}
    </section>
  );
}

/** Qué significa cada marcador; solo lista los tipos que hay en el mapa. */
function Leyenda({ puntos }: { puntos: PuntoMapa[] }) {
  const hay = (t: PuntoMapa["tipo"]) => puntos.some((p) => p.tipo === t);
  const items = [
    hay("origen") && { tipo: "origen", texto: "O", nombre: "Origen" },
    hay("destino") && { tipo: "destino", texto: "D", nombre: "Destino" },
    hay("parada") && { tipo: "parada", texto: "1", nombre: "Parada, en orden" },
    hay("frontera") && { tipo: "frontera", texto: "2", nombre: "Paso de frontera" },
  ].filter(Boolean) as { tipo: string; texto: string; nombre: string }[];
  if (!items.length) return null;
  return (
    <ul
      aria-label="Leyenda del mapa"
      className="absolute bottom-6 left-2 z-[1000] flex flex-col gap-1.5 rounded-md border bg-card/95 px-3 py-2 text-xs shadow-sm"
    >
      {items.map((i) => (
        <li key={i.tipo} className="flex items-center gap-2">
          <span aria-hidden className={`mapa-marca mapa-marca-${i.tipo} mapa-marca-leyenda`}>
            <span className="mapa-marca-texto">{i.texto}</span>
          </span>
          {i.nombre}
        </li>
      ))}
    </ul>
  );
}
