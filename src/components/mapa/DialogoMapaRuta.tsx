import type { Localidad } from "@/api/tipos";
import { Aviso } from "@/components/comunes";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { MapaDiferido, type PuntoMapa, type TipoPunto, tieneUbicacion } from "./index";

/** Un lugar fuera del catálogo con su punto: elegido en el mapa o copiado al cotizar. */
export type PuntoLibre = { nombre: string; latitud: number | null; longitud: number | null; frontera?: boolean };

type Lugar = Localidad | PuntoLibre | string;

const esLocalidad = (l: Lugar): l is Localidad => typeof l !== "string" && "ciudad" in l;

/**
 * Mapa de una solicitud o de la ruta cotizada: origen, destino y sus paradas en orden. Los
 * lugares sin coordenadas (escritos sin elegirlos en el mapa) se nombran debajo.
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
  origen: Lugar;
  destino: Lugar;
  /** Paradas intermedias de la ruta, en orden. */
  paradas?: (Localidad | PuntoLibre)[];
  /** Nombre de la ruta autorizada; sin ella se traza una línea directa. */
  ruta?: string | null;
}) {
  const nombre = (l: Lugar) => (typeof l === "string" ? l.trim() : esLocalidad(l) ? l.ciudad : l.nombre);
  const ubicacion = (l: Lugar) =>
    typeof l === "string"
      ? null
      : esLocalidad(l)
        ? tieneUbicacion(l)
          ? { latitud: l.latitud, longitud: l.longitud }
          : null
        : l.latitud != null && l.longitud != null
          ? { latitud: l.latitud, longitud: l.longitud }
          : null;
  const esFrontera = (l: Localidad | PuntoLibre) => (esLocalidad(l) ? l.tipo === "FRONTERA" : !!l.frontera);
  // Un extremo sin elegir todavía (texto vacío) no se dibuja ni se nombra.
  const tramo = (
    [
      { lugar: origen, tipo: "origen" },
      ...paradas.map((l) => ({ lugar: l, tipo: (esFrontera(l) ? "frontera" : "parada") as TipoPunto })),
      { lugar: destino, tipo: "destino" },
    ] as { lugar: Lugar; tipo: TipoPunto }[]
  ).filter((t) => nombre(t.lugar));
  const completa = !!nombre(origen) && !!nombre(destino);
  const titulo = completa ? `${nombre(origen)} → ${nombre(destino)}` : nombre(origen) || nombre(destino);
  // Las paradas se numeran en el orden del recorrido; el rótulo dice qué es cada punto.
  let orden = 0;
  const puntos: PuntoMapa[] = tramo.flatMap(({ lugar, tipo }, i) => {
    const intermedia = tipo === "parada" || tipo === "frontera";
    if (intermedia) orden++;
    const punto = ubicacion(lugar);
    if (!punto) return [];
    const n = nombre(lugar);
    const rotulo =
      tipo === "origen"
        ? `Origen · ${n}`
        : tipo === "destino"
          ? `Destino · ${n}`
          : tipo === "frontera"
            ? `${orden} · Frontera · ${n}`
            : `${orden} · ${n}`;
    return [
      {
        id: `${i}-${n}`,
        latitud: punto.latitud,
        longitud: punto.longitud,
        etiqueta: rotulo,
        tipo,
        orden: intermedia ? orden : undefined,
      },
    ];
  });
  const sinUbicar = tramo.filter(({ lugar }) => !ubicacion(lugar)).map((t) => nombre(t.lugar));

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
              Sin ubicación en el mapa: {sinUbicar.join(", ")}. Elíjalas en el mapa o ubíquelas en Parametrización →
              Localidades.
            </Aviso>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
