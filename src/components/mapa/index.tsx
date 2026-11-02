import { lazy, Suspense } from "react";
import type { Localidad } from "@/api/tipos";

export type TipoPunto = "origen" | "destino" | "parada" | "frontera" | "elegido";
export type PuntoMapa = { id: string | number; latitud: number; longitud: number; etiqueta: string; tipo: TipoPunto };

export type PropsMapa = {
  puntos: PuntoMapa[];
  /** Línea del recorrido, en orden. */
  recorrido?: [number, number][];
  /** Con esto el mapa es editable: un clic elige ese punto. */
  alElegir?: (latitud: number, longitud: number) => void;
  /** Nombre accesible del mapa. */
  etiqueta: string;
  className?: string;
};

// Leaflet solo se descarga cuando se abre un mapa.
const Mapa = lazy(() => import("./Mapa"));

export function MapaDiferido(props: PropsMapa) {
  return (
    <Suspense
      fallback={
        <div className="flex h-80 items-center justify-center rounded-md border bg-muted text-sm text-muted-foreground">
          Cargando mapa…
        </div>
      }
    >
      <Mapa {...props} />
    </Suspense>
  );
}

export const tieneUbicacion = (
  l: Pick<Localidad, "latitud" | "longitud"> | undefined,
): l is Localidad & { latitud: number; longitud: number } => l?.latitud != null && l.longitud != null;

/** «-0,9677; -80,7089»: coma decimal y punto y coma entre latitud y longitud. */
export const textoCoordenadas = (latitud: number, longitud: number) =>
  `${latitud.toFixed(4).replace(".", ",")}; ${longitud.toFixed(4).replace(".", ",")}`;
