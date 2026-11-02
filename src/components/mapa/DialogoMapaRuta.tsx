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
  const puntos: PuntoMapa[] = tramo.flatMap(({ lugar, tipo }, i) =>
    typeof lugar !== "string" && tieneUbicacion(lugar)
      ? [{ id: `${i}-${lugar.id}`, latitud: lugar.latitud, longitud: lugar.longitud, etiqueta: lugar.ciudad, tipo }]
      : [],
  );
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
              ? `Recorrido de la ruta autorizada ${ruta}: ${tramo.map((t) => nombre(t.lugar)).join(" → ")}.`
              : "Sin ruta autorizada entre estas ciudades: la línea es directa, no el camino."}
        </DialogDescription>
        <div className="mt-4 flex flex-col gap-3">
          <MapaDiferido
            etiqueta={`Mapa de ${titulo}`}
            className="h-[min(60vh,480px)]"
            puntos={puntos}
            recorrido={puntos.map((p) => [p.latitud, p.longitud])}
          />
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
