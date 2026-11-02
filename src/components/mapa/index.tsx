import { lazy, Suspense } from "react";
import type { Localidad } from "@/api/tipos";

export type TipoPunto = "origen" | "destino" | "parada" | "frontera" | "elegido";
export type PuntoMapa = {
  id: string | number;
  latitud: number;
  longitud: number;
  etiqueta: string;
  tipo: TipoPunto;
  /** Nombre siempre visible; por defecto, todos menos las paradas (que lo muestran al pasar el mouse). */
  etiquetaFija?: boolean;
  /** Número de la parada en el recorrido (1, 2…). */
  orden?: number;
  /** El punto no cambia el encuadre (p. ej. el que se acaba de marcar con un clic). */
  sinEncuadre?: boolean;
};

export type PropsMapa = {
  puntos: PuntoMapa[];
  /** Línea del recorrido, en orden. */
  recorrido?: [number, number][];
  /** Con esto el mapa es editable: un clic elige ese punto. */
  alElegir?: (latitud: number, longitud: number) => void;
  /** Con esto cada punto se elige con un clic (por ejemplo, una localidad del catálogo). */
  alElegirPunto?: (id: string | number) => void;
  /** Muestra qué significa cada marcador del recorrido. */
  leyenda?: boolean;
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
