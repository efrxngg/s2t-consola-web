import type { Localidad } from "@/api/tipos";
import { Aviso } from "@/components/comunes";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { MapaDiferido, type PuntoMapa, type TipoPunto, tieneUbicacion } from "./index";

/**
 * Mapa de una solicitud: origen, destino y, si hay ruta autorizada, sus paradas en orden.
 * Las localidades sin coordenadas o escritas fuera del catálogo se nombran debajo.
 */
export function DialogoMapaRuta({
  abierto,
  alCerrar,
  origen,
  destino,
  paradas = [],
  ruta,
}: {
  abierto: boolean;
  alCerrar: () => void;
  origen: Localidad | string;
  destino: Localidad | string;
  /** Paradas intermedias de la ruta autorizada, en orden. */
  paradas?: Localidad[];
  /** Nombre de la ruta autorizada; sin ella se traza una línea directa. */
  ruta?: string | null;
}) {
  const nombre = (l: Localidad | string) => (typeof l === "string" ? l.trim() : l.ciudad);
  // Un extremo sin elegir todavía (texto vacío) no se dibuja ni se nombra.
  const tramo = (
    [
      { lugar: origen, tipo: "origen" },
      ...paradas.map((l) => ({ lugar: l, tipo: (l.tipo === "FRONTERA" ? "frontera" : "parada") as TipoPunto })),
      { lugar: destino, tipo: "destino" },
    ] as { lugar: Localidad | string; tipo: TipoPunto }[]
  ).filter((t) => nombre(t.lugar));
  const completa = !!nombre(origen) && !!nombre(destino);
  const titulo = completa ? `${nombre(origen)} → ${nombre(destino)}` : nombre(origen) || nombre(destino);
  // Las paradas se numeran en el orden del recorrido; el rótulo dice qué es cada punto.
  let orden = 0;
  const puntos: PuntoMapa[] = tramo.flatMap(({ lugar, tipo }, i) => {
    const intermedia = tipo === "parada" || tipo === "frontera";
    if (intermedia) orden++;
    if (typeof lugar === "string" || !tieneUbicacion(lugar)) return [];
    const rotulo =
      tipo === "origen"
        ? `Origen · ${lugar.ciudad}`
        : tipo === "destino"
          ? `Destino · ${lugar.ciudad}`
          : tipo === "frontera"
            ? `${orden} · Frontera · ${lugar.ciudad}`
            : `${orden} · ${lugar.ciudad}`;
    return [
      {
        id: `${i}-${lugar.id}`,
        latitud: lugar.latitud,
        longitud: lugar.longitud,
        etiqueta: rotulo,
        tipo,
        orden: intermedia ? orden : undefined,
      },
    ];
  });
  const sinUbicar = tramo
    .filter(({ lugar }) => typeof lugar === "string" || !tieneUbicacion(lugar))
    .map((t) => nombre(t.lugar));

  return (
    <Dialog open={abierto} onOpenChange={(a) => !a && alCerrar()}>
      <DialogContent className="w-[min(900px,calc(100vw-2rem))]">
        <DialogTitle>{titulo}</DialogTitle>
        <DialogDescription>
          {!completa
            ? `Elija también el ${nombre(origen) ? "destino" : "origen"} para ver la ruta completa.`
            : ruta
              ? `Ruta autorizada ${ruta}, con sus paradas en orden.`
              : "Sin ruta autorizada entre estas ciudades: la línea es directa, no el camino."}
        </DialogDescription>
        <div className="mt-4 flex flex-col gap-3">
          <MapaDiferido
            etiqueta={`Mapa de ${titulo}`}
            className="h-[min(60vh,480px)]"
            puntos={puntos}
            recorrido={puntos.map((p) => [p.latitud, p.longitud])}
            leyenda
          />
          {/* El recorrido en texto, con los mismos marcadores: las paradas cercanas se enciman en el mapa. */}
          {completa && (
            <ol aria-label="Recorrido" className="flex flex-wrap items-center gap-x-1.5 gap-y-2 text-sm">
              {tramo.map((t, i) => {
                const n = tramo.slice(0, i + 1).filter((x) => x.tipo === "parada" || x.tipo === "frontera").length;
                const marca = t.tipo === "origen" ? "O" : t.tipo === "destino" ? "D" : String(n);
                return (
                  <li key={`${i}-${nombre(t.lugar)}`} className="flex items-center gap-1.5">
                    {i > 0 && (
                      <span aria-hidden className="text-muted-foreground">
                        →
                      </span>
                    )}
                    <span aria-hidden className={`mapa-marca mapa-marca-${t.tipo} mapa-marca-leyenda`}>
                      <span className="mapa-marca-texto">{marca}</span>
                    </span>
                    <span>
                      {nombre(t.lugar)}
                      {t.tipo === "frontera" && <span className="text-muted-foreground"> (frontera)</span>}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
          {sinUbicar.length > 0 && (
            <Aviso tono="info">
              Sin ubicación en el mapa: {sinUbicar.join(", ")}. Se ubican en Parametrización → Localidades.
            </Aviso>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
