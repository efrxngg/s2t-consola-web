import { useQuery } from "@tanstack/react-query";
import { MapIcon, MapPinIcon } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { api } from "@/api/cliente";
import type { Localidad } from "@/api/tipos";
import { MapaDiferido } from "@/components/mapa";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Lo elegido: una localidad del catálogo (id) o, si se permite, una ciudad escrita (id null). */
export type ValorLocalidad = { id: number | null; texto: string };

export const VACIO: ValorLocalidad = { id: null, texto: "" };

/** Texto con que la API guarda la localidad en la solicitud: «Manta, Ecuador». */
export const nombreLocalidad = (l: Pick<Localidad, "ciudad" | "pais">) => `${l.ciudad}, ${l.pais}`;

const normalizar = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();

/** Localidades activas del catálogo, para los selectores de origen y destino. */
export function useLocalidades() {
  return useQuery({
    queryKey: ["localidades", "activas"],
    queryFn: () => api.get<Localidad[]>("/localidades?activas=true"),
    staleTime: 5 * 60_000,
  });
}

/** «Manabí · Ecuador» o, si es paso de frontera, «Paso de frontera · Carchi · Ecuador». */
export const detalleLocalidad = (l: Localidad) =>
  [l.tipo === "FRONTERA" && "Paso de frontera", l.provincia, l.pais].filter(Boolean).join(" · ");

/**
 * Campo con búsqueda (combobox) para elegir una ciudad del catálogo de localidades.
 * Busca por ciudad, provincia o país, sin importar tildes. Con permitirTexto acepta una
 * ciudad que no está en el catálogo, marcada como no catalogada; con onCrear ofrece
 * agregarla al catálogo. excluir oculta las localidades ya elegidas en otro campo. Con
 * onVerMapa, la localidad elegida que tiene coordenadas ofrece verla en el mapa; con
 * elegirEnMapa, mientras no hay una elegida el ícono abre el mapa del catálogo para elegirla.
 */
export function SelectorLocalidad({
  etiqueta,
  valor,
  onCambio,
  localidades,
  permitirTexto = false,
  onCrear,
  onVerMapa,
  elegirEnMapa = false,
  excluir = [],
  etiquetaOculta = false,
  error,
  placeholder = "Escriba la ciudad",
  className,
}: {
  etiqueta: string;
  valor: ValorLocalidad;
  onCambio: (v: ValorLocalidad) => void;
  localidades: Localidad[];
  permitirTexto?: boolean;
  onCrear?: (texto: string) => void;
  onVerMapa?: (l: Localidad) => void;
  elegirEnMapa?: boolean;
  excluir?: number[];
  etiquetaOculta?: boolean;
  error?: string;
  placeholder?: string;
  className?: string;
}) {
  const id = useId();
  const [eligiendoEnMapa, setEligiendoEnMapa] = useState(false);
  const [abierto, setAbierto] = useState(false);
  const [activa, setActiva] = useState(0);
  const elegida = valor.id != null ? localidades.find((l) => l.id === valor.id) : undefined;

  const opciones = useMemo(() => {
    const q = normalizar(valor.texto);
    const disponibles = localidades.filter((l) => l.id === valor.id || !excluir.includes(l.id));
    // Con una localidad ya elegida se muestra la lista completa para cambiarla.
    if (!q || elegida) return disponibles.slice(0, 50);
    const empieza: Localidad[] = [];
    const contiene: Localidad[] = [];
    for (const l of disponibles) {
      const ciudad = normalizar(l.ciudad);
      if (ciudad.startsWith(q)) empieza.push(l);
      else if (normalizar(`${l.ciudad} ${l.provincia} ${l.pais}`).includes(q)) contiene.push(l);
    }
    return [...empieza, ...contiene].slice(0, 50);
  }, [valor.texto, valor.id, localidades, elegida, excluir]);

  const escrita = valor.texto.trim();
  const sinCoincidencia =
    !elegida &&
    escrita.length > 1 &&
    !opciones.some((l) => normalizar(l.ciudad) === normalizar(escrita.split(",")[0] ?? ""));
  const ofrecerTexto = permitirTexto && sinCoincidencia;
  const ofrecerCrear = !!onCrear && sinCoincidencia;
  // Opciones extra al final de la lista: usar el texto tal cual y agregarlo al catálogo.
  const extras = [ofrecerTexto && "texto", ofrecerCrear && "crear"].filter(Boolean) as ("texto" | "crear")[];
  const total = opciones.length + extras.length;

  const elegir = (l: Localidad) => {
    onCambio({ id: l.id, texto: nombreLocalidad(l) });
    setAbierto(false);
  };
  const usarTexto = () => {
    onCambio({ id: null, texto: escrita });
    setAbierto(false);
  };
  const crear = () => {
    setAbierto(false);
    onCrear?.(escrita);
  };
  const confirmar = (i: number) => {
    const l = opciones[i];
    if (l) elegir(l);
    else if (extras[i - opciones.length] === "texto") usarTexto();
    else if (extras[i - opciones.length] === "crear") crear();
  };

  // Al salir sin elegir: si lo escrito coincide con una sola ciudad del catálogo, se toma esa.
  const alSalir = () => {
    setAbierto(false);
    if (elegida || !escrita) return;
    const ciudad = normalizar(escrita.split(",")[0] ?? "");
    const iguales = localidades.filter(
      (l) => normalizar(l.ciudad) === ciudad || normalizar(nombreLocalidad(l)) === normalizar(escrita),
    );
    if (iguales.length === 1 && iguales[0]) elegir(iguales[0]);
  };

  const ayuda = elegida
    ? detalleLocalidad(elegida)
    : escrita && valor.id == null && permitirTexto && !abierto
      ? "No está en el catálogo: se cotizará como ruta especial"
      : null;

  return (
    <div className={cn("relative flex flex-col gap-1.5", className)}>
      <Label htmlFor={id} className={etiquetaOculta ? "sr-only" : undefined}>
        {etiqueta}
      </Label>
      <div className="relative">
        {/* El ícono abre el mapa: con una localidad ubicada, para verla; sin elegir, para elegirla. */}
        {onVerMapa && elegida && elegida.latitud != null && elegida.longitud != null ? (
          <button
            type="button"
            title="Ver en el mapa"
            aria-label={`Ver ${elegida.ciudad} en el mapa`}
            className="absolute top-1 left-1 z-10 flex size-8 items-center justify-center rounded text-[#1F5F8B] hover:bg-muted"
            onClick={() => onVerMapa(elegida)}
          >
            <MapPinIcon className="size-4" aria-hidden />
          </button>
        ) : elegirEnMapa && !elegida ? (
          <button
            type="button"
            title="Elegir en el mapa"
            aria-label={`Elegir ${etiqueta.toLowerCase()} en el mapa`}
            className="absolute top-1 left-1 z-10 flex size-8 items-center justify-center rounded text-[#1F5F8B] hover:bg-muted"
            onClick={() => {
              setAbierto(false);
              setEligiendoEnMapa(true);
            }}
          >
            <MapPinIcon className="size-4" aria-hidden />
          </button>
        ) : (
          <MapPinIcon className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground" aria-hidden />
        )}
        <Input
          id={id}
          role="combobox"
          aria-expanded={abierto}
          aria-controls={`${id}-lista`}
          aria-autocomplete="list"
          aria-activedescendant={abierto && total ? `${id}-op-${activa}` : undefined}
          aria-invalid={!!error}
          aria-describedby={ayuda || error ? `${id}-nota` : undefined}
          autoComplete="off"
          className="pl-9"
          placeholder={placeholder}
          value={valor.texto}
          // La lista se abre al hacer clic, escribir o bajar con la flecha; no con el foco
          // automático de un diálogo.
          onFocus={(e) => e.currentTarget.select()}
          onClick={() => {
            setAbierto(true);
            setActiva(0);
          }}
          onBlur={alSalir}
          onChange={(e) => {
            onCambio({ id: null, texto: e.target.value });
            setAbierto(true);
            setActiva(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              setAbierto(true);
              if (total) setActiva((a) => (a + (e.key === "ArrowDown" ? 1 : total - 1)) % total);
            } else if (e.key === "Enter" && abierto && total) {
              e.preventDefault();
              confirmar(activa);
            } else if (e.key === "Escape" && abierto) {
              // Cierra solo la lista, no el diálogo que contiene el campo.
              e.stopPropagation();
              setAbierto(false);
            }
          }}
        />
      </div>
      {abierto && total > 0 && (
        <div
          id={`${id}-lista`}
          role="listbox"
          aria-label={etiqueta}
          className="absolute top-full right-0 left-0 z-20 mt-1 max-h-64 overflow-y-auto rounded-md border bg-popover py-1 text-popover-foreground shadow-md"
        >
          {opciones.map((l, i) => (
            // biome-ignore lint/a11y/useKeyWithClickEvents: el teclado se maneja en el campo (patrón combobox)
            <div
              key={l.id}
              id={`${id}-op-${i}`}
              role="option"
              tabIndex={-1}
              aria-selected={i === activa}
              className={cn(
                "flex cursor-pointer items-baseline justify-between gap-3 px-3 py-2 text-sm",
                i === activa && "bg-muted",
              )}
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActiva(i)}
              onClick={() => elegir(l)}
            >
              <span className="font-medium">{l.ciudad}</span>
              <span className="text-xs text-muted-foreground">{detalleLocalidad(l)}</span>
            </div>
          ))}
          {extras.map((extra, j) => {
            const i = opciones.length + j;
            return (
              // biome-ignore lint/a11y/useKeyWithClickEvents: el teclado se maneja en el campo (patrón combobox)
              <div
                key={extra}
                id={`${id}-op-${i}`}
                role="option"
                tabIndex={-1}
                aria-selected={activa === i}
                className={cn("cursor-pointer border-t px-3 py-2 text-sm", activa === i && "bg-muted")}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActiva(i)}
                onClick={extra === "texto" ? usarTexto : crear}
              >
                {extra === "texto" ? (
                  <>
                    Usar «{escrita}» <span className="text-xs text-muted-foreground">(ciudad no catalogada)</span>
                  </>
                ) : (
                  <>Agregar «{escrita}» al catálogo…</>
                )}
              </div>
            );
          })}
        </div>
      )}
      {abierto && total === 0 && escrita && (
        <p className="absolute top-full right-0 left-0 z-20 mt-1 rounded-md border bg-popover px-3 py-2 text-sm text-muted-foreground shadow-md">
          No hay ciudades con «{escrita}» en el catálogo.
        </p>
      )}
      {(error || ayuda) && (
        <span className="flex flex-wrap items-center gap-x-2 text-xs">
          <span
            id={`${id}-nota`}
            role={error ? "alert" : undefined}
            className={error ? "text-destructive" : "text-muted-foreground"}
          >
            {error ?? ayuda}
          </span>
          {!error && elegida && onVerMapa && elegida.latitud != null && elegida.longitud != null && (
            <button
              type="button"
              className="inline-flex items-center gap-1 font-medium text-[#1F5F8B] hover:underline"
              onClick={() => onVerMapa(elegida)}
            >
              <MapIcon className="size-3.5" aria-hidden /> Ver en el mapa
            </button>
          )}
        </span>
      )}
      {elegirEnMapa && (
        <Dialog open={eligiendoEnMapa} onOpenChange={setEligiendoEnMapa}>
          <DialogContent className="w-[min(900px,calc(100vw-2rem))]">
            <DialogTitle>Elegir {etiqueta.toLowerCase()} en el mapa</DialogTitle>
            <DialogDescription>
              Haga clic en una ciudad o paso de frontera del catálogo. Las que todavía no tienen ubicación no aparecen:
              búsquelas escribiendo su nombre.
            </DialogDescription>
            <div className="mt-4">
              <MapaDiferido
                etiqueta={`Localidades del catálogo para elegir ${etiqueta.toLowerCase()}`}
                className="h-[min(60vh,480px)]"
                puntos={localidades
                  .filter((l) => l.latitud != null && l.longitud != null && !excluir.includes(l.id))
                  .map((l) => ({
                    id: l.id,
                    latitud: l.latitud as number,
                    longitud: l.longitud as number,
                    etiqueta: `${l.ciudad} · ${detalleLocalidad(l)}`,
                    tipo: l.tipo === "FRONTERA" ? "frontera" : "parada",
                    etiquetaFija: false,
                  }))}
                alElegirPunto={(idPunto) => {
                  const l = localidades.find((x) => x.id === idPunto);
                  if (l) elegir(l);
                  setEligiendoEnMapa(false);
                }}
              />
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
