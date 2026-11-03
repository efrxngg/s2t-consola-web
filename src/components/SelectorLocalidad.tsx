import { useMutation, useQuery } from "@tanstack/react-query";
import { MapIcon, MapPinIcon, SearchIcon, XIcon } from "lucide-react";
import { useId, useMemo, useRef, useState } from "react";
import { api, mensajeDeError } from "@/api/cliente";
import type { Localidad } from "@/api/tipos";
import { MapaDiferido } from "@/components/mapa";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Lo que hay en un punto del mapa según OpenStreetMap (lo responde el BFF). */
export type LugarDelPunto = {
  nombre: string;
  ciudad: string | null;
  provincia: string | null;
  pais: string | null;
  latitud: number;
  longitud: number;
};

/** Datos extra para el alta de una localidad que se eligió en el mapa. */
export type DatosParaCrear = { provincia?: string; pais?: string; latitud?: number; longitud?: number };

/** Lo elegido: una localidad del catálogo (id) o, si se permite, una ciudad escrita (id null). */
/**
 * Lo elegido: una localidad del catálogo (id) o, si se permite, una ciudad escrita (id null).
 * Una ciudad escrita que se eligió en el mapa trae además su punto.
 */
export type ValorLocalidad = { id: number | null; texto: string; latitud?: number | null; longitud?: number | null };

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
  [l.tipo === "FRONTERA" && "Paso de frontera", l.provincia, l.pais, l.etiquetas?.join(", ")]
    .filter(Boolean)
    .join(" · ");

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
  limpiable = true,
  error,
  placeholder = "Escriba la ciudad",
  className,
}: {
  etiqueta: string;
  valor: ValorLocalidad;
  onCambio: (v: ValorLocalidad) => void;
  localidades: Localidad[];
  permitirTexto?: boolean;
  onCrear?: (texto: string, datos?: DatosParaCrear) => void;
  onVerMapa?: (l?: Localidad) => void;
  elegirEnMapa?: boolean;
  excluir?: number[];
  etiquetaOculta?: boolean;
  /** Botón para vaciar el campo; las paradas de una ruta ya tienen el suyo para quitarse. */
  limpiable?: boolean;
  error?: string;
  placeholder?: string;
  className?: string;
}) {
  const id = useId();
  const [eligiendoEnMapa, setEligiendoEnMapa] = useState(false);
  const campo = useRef<HTMLInputElement>(null);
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

  // Una ciudad escrita que se eligió en el mapa conserva su punto.
  const textoUbicado = !elegida && valor.id == null && valor.latitud != null && valor.longitud != null;
  const ayuda = elegida
    ? detalleLocalidad(elegida)
    : escrita && valor.id == null && permitirTexto && !abierto
      ? textoUbicado
        ? "No está en el catálogo (ubicada en el mapa): se cotizará como ruta especial"
        : "No está en el catálogo: se cotizará como ruta especial"
      : null;

  return (
    <div className={cn("relative flex flex-col gap-1.5", className)}>
      <Label htmlFor={id} className={etiquetaOculta ? "sr-only" : undefined}>
        {etiqueta}
      </Label>
      <div className="relative">
        {/* El ícono abre el mapa para elegir la localidad o cambiarla; sin ese modo, con una ya
            ubicada, abre el mapa para verla. La ruta completa se ve con «Ver en el mapa». */}
        {elegirEnMapa ? (
          <button
            type="button"
            title={elegida ? "Cambiar en el mapa" : "Elegir en el mapa"}
            aria-label={`${elegida ? "Cambiar" : "Elegir"} ${etiqueta.toLowerCase()} en el mapa`}
            className="absolute top-1 left-1 z-10 flex size-8 items-center justify-center rounded text-[#1F5F8B] hover:bg-muted"
            onClick={() => {
              setAbierto(false);
              setEligiendoEnMapa(true);
            }}
          >
            <MapPinIcon className="size-4" aria-hidden />
          </button>
        ) : onVerMapa && elegida && elegida.latitud != null && elegida.longitud != null ? (
          <button
            type="button"
            title="Ver en el mapa"
            aria-label={`Ver ${elegida.ciudad} en el mapa`}
            className="absolute top-1 left-1 z-10 flex size-8 items-center justify-center rounded text-[#1F5F8B] hover:bg-muted"
            onClick={() => onVerMapa(elegida)}
          >
            <MapPinIcon className="size-4" aria-hidden />
          </button>
        ) : (
          <MapPinIcon className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground" aria-hidden />
        )}
        <Input
          ref={campo}
          id={id}
          role="combobox"
          aria-expanded={abierto}
          aria-controls={`${id}-lista`}
          aria-autocomplete="list"
          aria-activedescendant={abierto && total ? `${id}-op-${activa}` : undefined}
          aria-invalid={!!error}
          aria-describedby={ayuda || error ? `${id}-nota` : undefined}
          autoComplete="off"
          className={cn("pl-9", limpiable && valor.texto && "pr-9")}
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
        {limpiable && valor.texto && (
          <button
            type="button"
            title={`Limpiar ${etiqueta.toLowerCase()}`}
            aria-label={`Limpiar ${etiqueta.toLowerCase()}`}
            className="absolute top-1 right-1 flex size-8 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
            // Sin quitar el foco del campo, para seguir escribiendo después de limpiar.
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              onCambio(VACIO);
              setAbierto(false);
              campo.current?.focus();
            }}
          >
            <XIcon className="size-4" aria-hidden />
          </button>
        )}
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
          {!error && onVerMapa && (textoUbicado || (elegida?.latitud != null && elegida.longitud != null)) && (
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
      {elegirEnMapa && eligiendoEnMapa && (
        <ElegirEnMapa
          etiqueta={etiqueta}
          localidades={localidades.filter((l) => l.id === valor.id || !excluir.includes(l.id))}
          actual={elegida}
          permitirTexto={permitirTexto}
          alElegir={(l) => {
            elegir(l);
            setEligiendoEnMapa(false);
          }}
          alUsarTexto={(texto, punto) => {
            onCambio({ id: null, texto, latitud: punto?.latitud ?? null, longitud: punto?.longitud ?? null });
            setEligiendoEnMapa(false);
          }}
          alCrear={
            onCrear &&
            ((texto, datos) => {
              setEligiendoEnMapa(false);
              onCrear(texto, datos);
            })
          }
          alCerrar={() => setEligiendoEnMapa(false)}
        />
      )}
    </div>
  );
}

/**
 * Elegir una localidad en el mapa del catálogo. El buscador filtra los puntos del mapa (que se
 * acerca a los que coinciden) y lista los resultados, incluso los que aún no tienen ubicación.
 * Lo que no está en el catálogo se busca en OpenStreetMap a pedido (Nominatim no admite una
 * consulta por tecla) y se marca como un punto elegido en el mapa.
 */
function ElegirEnMapa({
  etiqueta,
  localidades,
  actual,
  permitirTexto,
  alElegir,
  alUsarTexto,
  alCrear,
  alCerrar,
}: {
  etiqueta: string;
  localidades: Localidad[];
  /** La localidad elegida ahora: se marca en el mapa y un clic en otra la reemplaza. */
  actual?: Localidad;
  permitirTexto: boolean;
  alElegir: (l: Localidad) => void;
  /** Usar una ciudad que no está en el catálogo; si se eligió en el mapa, con su punto. */
  alUsarTexto: (texto: string, punto?: { latitud: number; longitud: number }) => void;
  alCrear?: (texto: string, datos?: DatosParaCrear) => void;
  alCerrar: () => void;
}) {
  const [consulta, setConsulta] = useState("");
  // Punto elegido fuera de los del catálogo (con un clic o desde la búsqueda), y lo que
  // OpenStreetMap dice que hay ahí. Si llega de la búsqueda, el mapa se acerca a él.
  const [libre, setLibre] = useState<{ latitud: number; longitud: number; encuadrar: boolean } | null>(null);
  const lugar = useMutation({
    mutationFn: (p: { latitud: number; longitud: number }) =>
      api.get<LugarDelPunto | null>(`/geocodificacion/punto?lat=${p.latitud}&lon=${p.longitud}`),
  });
  // Un resultado de la búsqueda ya trae ciudad, provincia y país: no se vuelve a preguntar qué
  // hay en su punto (el centro de un cantón puede caer en otra parroquia).
  const [deLaBusqueda, setDeLaBusqueda] = useState<LugarDelPunto | null>(null);
  const elegirLibre = (latitud: number, longitud: number) => {
    setDeLaBusqueda(null);
    setLibre({ latitud, longitud, encuadrar: false });
    lugar.mutate({ latitud, longitud });
  };
  const buscarEnMapa = useMutation({
    mutationFn: (q: string) => api.get<LugarDelPunto[]>(`/geocodificacion?q=${encodeURIComponent(q)}`),
  });
  const buscados = buscarEnMapa.data;
  const elegirBuscado = (b: LugarDelPunto) => {
    lugar.reset();
    setDeLaBusqueda(b);
    setLibre({ latitud: b.latitud, longitud: b.longitud, encuadrar: true });
    buscarEnMapa.reset();
  };
  const encontrado = deLaBusqueda ?? lugar.data;
  // Si el lugar ya está en el catálogo, se ofrece esa localidad en vez de crear otra.
  const delCatalogo =
    encontrado?.ciudad && encontrado.pais
      ? localidades.find(
          (l) =>
            normalizar(l.ciudad) === normalizar(encontrado.ciudad ?? "") &&
            normalizar(l.pais) === normalizar(encontrado.pais ?? ""),
        )
      : undefined;
  const q = normalizar(consulta);
  const coinciden = useMemo(() => {
    if (!q) return localidades;
    const empieza = localidades.filter((l) => normalizar(l.ciudad).startsWith(q));
    const contiene = localidades.filter(
      (l) => !empieza.includes(l) && normalizar(`${l.ciudad} ${l.provincia} ${l.pais}`).includes(q),
    );
    return [...empieza, ...contiene];
  }, [localidades, q]);
  const enMapa = coinciden.filter((l) => l.latitud != null && l.longitud != null);
  const texto = consulta.trim();
  const que = etiqueta.toLowerCase();

  return (
    <Dialog open onOpenChange={(a) => !a && alCerrar()}>
      <DialogContent className="w-[min(900px,calc(100vw-2rem))]">
        <DialogTitle>
          {actual ? "Cambiar" : "Elegir"} {que} en el mapa
        </DialogTitle>
        <DialogDescription>
          {actual && (
            <>
              Actual: <strong className="text-foreground">{nombreLocalidad(actual)}</strong>. Haga clic en otra para
              reemplazarla.{" "}
            </>
          )}
          Busque la ciudad o haga clic en un punto del catálogo. Si no está en el catálogo, búsquela en el mapa
          (OpenStreetMap) o haga clic en cualquier lugar del mapa.
        </DialogDescription>
        <div className="mt-4 flex flex-col gap-3">
          <div className="relative">
            <SearchIcon
              className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground"
              aria-hidden
            />
            <Input
              type="search"
              className="pl-9"
              aria-label={`Buscar ${que}`}
              placeholder="Ciudad, provincia o país"
              value={consulta}
              onChange={(e) => {
                setConsulta(e.target.value);
                buscarEnMapa.reset();
              }}
              onKeyDown={(e) => {
                // Enter elige el primer resultado del catálogo o, si no hay, busca en OpenStreetMap.
                if (e.key !== "Enter" || !q) return;
                e.preventDefault();
                if (coinciden[0]) alElegir(coinciden[0]);
                else if (texto.length >= 3) buscarEnMapa.mutate(texto);
              }}
            />
          </div>
          {q && (
            <div aria-live="polite" className="flex flex-col gap-2">
              {coinciden.length > 0 ? (
                <ul
                  aria-label="Resultados"
                  className="flex max-h-40 flex-col divide-y overflow-y-auto rounded-md border text-sm"
                >
                  {coinciden.slice(0, 8).map((l) => (
                    <li key={l.id}>
                      <button
                        type="button"
                        className="flex w-full items-baseline justify-between gap-3 px-3 py-2 text-left hover:bg-muted"
                        onClick={() => alElegir(l)}
                      >
                        <span className="font-medium">{l.ciudad}</span>
                        <span className="text-xs text-muted-foreground">
                          {detalleLocalidad(l)}
                          {(l.latitud == null || l.longitud == null) && " · sin ubicación en el mapa"}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="flex flex-wrap items-center gap-2 rounded-md border bg-muted px-3 py-2 text-sm">
                  <span>No hay «{texto}» en el catálogo.</span>
                  {permitirTexto && texto.length > 1 && (
                    <Button type="button" size="sm" variant="outline" onClick={() => alUsarTexto(texto)}>
                      Usar «{texto}» (no catalogada)
                    </Button>
                  )}
                  {alCrear && texto.length > 1 && (
                    <Button type="button" size="sm" variant="outline" onClick={() => alCrear(texto)}>
                      Agregar «{texto}» al catálogo…
                    </Button>
                  )}
                </div>
              )}
              {texto.length >= 3 && !buscados && (
                <div>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={buscarEnMapa.isPending}
                    onClick={() => buscarEnMapa.mutate(texto)}
                  >
                    <MapPinIcon aria-hidden />
                    {buscarEnMapa.isPending ? "Buscando en el mapa…" : `Buscar «${texto}» en el mapa (OpenStreetMap)`}
                  </Button>
                </div>
              )}
              {buscarEnMapa.error && <p className="text-sm text-destructive">{mensajeDeError(buscarEnMapa.error)}</p>}
              {buscados && buscados.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  OpenStreetMap no encontró «{texto}». Pruebe con la provincia o el país, o haga clic en el mapa.
                </p>
              )}
              {buscados && buscados.length > 0 && (
                <ul
                  aria-label="Lugares en OpenStreetMap"
                  className="flex max-h-40 flex-col divide-y overflow-y-auto rounded-md border text-sm"
                >
                  {buscados.map((b) => (
                    <li key={`${b.latitud},${b.longitud}`}>
                      <button
                        type="button"
                        className="flex w-full items-start gap-2 px-3 py-2 text-left hover:bg-muted"
                        onClick={() => elegirBuscado(b)}
                      >
                        <MapPinIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                        <span>{b.nombre}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {libre && (
            <div
              aria-live="polite"
              className="flex flex-wrap items-center gap-2 rounded-md border bg-muted px-3 py-2 text-sm"
            >
              {lugar.isPending && <span className="text-muted-foreground">Buscando qué lugar es…</span>}
              {lugar.error && <span className="text-destructive">{mensajeDeError(lugar.error)}</span>}
              {lugar.isSuccess && !encontrado?.ciudad && (
                <span>No hay una ciudad o poblado en ese punto; haga clic más cerca de uno.</span>
              )}
              {encontrado?.ciudad && (
                <>
                  <span>
                    Punto elegido: <strong>{encontrado.ciudad}</strong>
                    {[encontrado.provincia, encontrado.pais].filter(Boolean).length > 0 &&
                      ` · ${[encontrado.provincia, encontrado.pais].filter(Boolean).join(" · ")}`}
                  </span>
                  {delCatalogo ? (
                    <Button type="button" size="sm" onClick={() => alElegir(delCatalogo)}>
                      Usar {delCatalogo.ciudad} del catálogo
                    </Button>
                  ) : (
                    <>
                      {permitirTexto && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            alUsarTexto([encontrado.ciudad, encontrado.pais].filter(Boolean).join(", "), {
                              latitud: encontrado.latitud,
                              longitud: encontrado.longitud,
                            })
                          }
                        >
                          Usar «{[encontrado.ciudad, encontrado.pais].filter(Boolean).join(", ")}» (no catalogada)
                        </Button>
                      )}
                      {alCrear && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            alCrear(encontrado.ciudad ?? "", {
                              provincia: encontrado.provincia ?? undefined,
                              pais: encontrado.pais ?? undefined,
                              latitud: encontrado.latitud,
                              longitud: encontrado.longitud,
                            })
                          }
                        >
                          Agregar «{encontrado.ciudad}» al catálogo…
                        </Button>
                      )}
                      {!permitirTexto && !alCrear && (
                        <span className="text-muted-foreground">
                          No está en el catálogo; agréguelo en Parametrización → Localidades.
                        </span>
                      )}
                    </>
                  )}
                </>
              )}
            </div>
          )}
          <MapaDiferido
            etiqueta={`Localidades del catálogo para elegir ${que}`}
            className="h-[min(55vh,440px)]"
            alElegir={elegirLibre}
            puntos={[
              ...(libre
                ? [
                    {
                      id: "libre",
                      latitud: libre.latitud,
                      longitud: libre.longitud,
                      etiqueta: encontrado?.ciudad ? `Elegido · ${encontrado.ciudad}` : "Punto elegido",
                      tipo: "frontera" as const,
                      etiquetaFija: true,
                      sinEncuadre: !libre.encuadrar,
                    },
                  ]
                : []),
              ...enMapa.map((l) =>
                l.id === actual?.id
                  ? {
                      id: l.id,
                      latitud: l.latitud as number,
                      longitud: l.longitud as number,
                      etiqueta: `Actual · ${l.ciudad}`,
                      tipo: "elegido" as const,
                      etiquetaFija: true,
                    }
                  : {
                      id: l.id,
                      latitud: l.latitud as number,
                      longitud: l.longitud as number,
                      etiqueta: `${l.ciudad} · ${detalleLocalidad(l)}`,
                      tipo: l.tipo === "FRONTERA" ? ("frontera" as const) : ("parada" as const),
                      // Con pocos resultados, sus nombres se ven sin pasar el mouse.
                      etiquetaFija: !!q && enMapa.length <= 5,
                    },
              ),
            ]}
            alElegirPunto={(id) => {
              const l = localidades.find((x) => x.id === id);
              if (l) alElegir(l);
            }}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
