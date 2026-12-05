import { valibotResolver } from "@hookform/resolvers/valibot";
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { MapPinIcon, PencilIcon, SearchIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import * as v from "valibot";
import { api, mensajeDeError } from "@/api/cliente";
import type { Localidad } from "@/api/tipos";
import { BotonIcono } from "@/components/BotonIcono";
import { CampoEtiquetas } from "@/components/CampoEtiquetas";
import { Aviso, Campo, Cargando } from "@/components/comunes";
import { MapaDiferido, textoCoordenadas } from "@/components/mapa";
import { type Pagina, Paginacion } from "@/components/Paginacion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Table, Td, Th } from "@/components/ui/table";
import { conLetras } from "@/lib/esquemas";
import { cn } from "@/lib/utils";
import { BotonEstado, DialogoFormulario, EstadoActivo, obligatorio, Seccion, useAccion, Vacio } from "./comun";

type Filtros = { q: string; tipo: string; pais: string; estado: string; ubicacion: string; etiqueta: string };
const SIN_FILTROS: Filtros = { q: "", tipo: "", pais: "", estado: "", ubicacion: "", etiqueta: "" };

/** Lo que suele haber en una parada; se suman las etiquetas que ya se usan en el catálogo. */
const ETIQUETAS_HABITUALES = [
  "Hotel",
  "Gasolinera",
  "Restaurante",
  "Parqueadero",
  "Taller mecánico",
  "Báscula",
  "Aduana",
  "Bodega",
];

type EtiquetaEnUso = { nombre: string; localidades: number };

function useEtiquetasEnUso() {
  return useQuery({
    queryKey: ["localidades", "etiquetas"],
    queryFn: () => api.get<EtiquetaEnUso[]>("/localidades/etiquetas"),
  });
}

type PaginaLocalidades = Pagina<Localidad> & { paises: string[] };

/** El texto se busca cuando se deja de escribir, no en cada tecla. */
function useDiferido<T>(valor: T, ms = 300) {
  const [diferido, setDiferido] = useState(valor);
  useEffect(() => {
    const t = setTimeout(() => setDiferido(valor), ms);
    return () => clearTimeout(t);
  }, [valor, ms]);
  return diferido;
}

/** Catálogo de localidades: de aquí se eligen el origen y el destino de solicitudes y rutas. */
export function PestanaLocalidades({ editable }: { editable: boolean }) {
  const [edicion, setEdicion] = useState<Localidad | "nueva" | null>(null);
  const [filtros, setFiltros] = useState<Filtros>(SIN_FILTROS);
  const [pagina, setPagina] = useState(1);
  const [tamano, setTamano] = useState(10);
  const q = useDiferido(filtros.q.trim());

  const params = new URLSearchParams({ pagina: String(pagina), tamano: String(tamano) });
  for (const [k, v] of Object.entries({ ...filtros, q })) if (v) params.set(k, v);
  const consulta = useQuery({
    queryKey: ["localidades", "buscar", params.toString()],
    queryFn: () => api.get<PaginaLocalidades>(`/localidades/buscar?${params}`),
    placeholderData: keepPreviousData,
  });
  const datos = consulta.data;
  const enUso = useEtiquetasEnUso();
  // Cambiar un filtro vuelve a la primera página.
  const filtrar = (cambio: Partial<Filtros>) => {
    setFiltros((x) => ({ ...x, ...cambio }));
    setPagina(1);
  };
  const conFiltros = Object.values(filtros).some(Boolean);

  return (
    <div className="flex flex-col gap-6">
      <Seccion
        titulo="Localidades"
        descripcion="Ciudades de cargue y entrega; la pareja origen → destino define la ruta autorizada"
        acciones={
          editable && (
            <Button size="sm" variant="outline" onClick={() => setEdicion("nueva")}>
              Agregar localidad
            </Button>
          )
        }
      >
        <div className="grid gap-3 border-b p-4 sm:grid-cols-2 lg:grid-cols-5">
          <Campo etiqueta="Buscar" className="sm:col-span-2 lg:col-span-5">
            <div className="relative">
              <SearchIcon
                className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground"
                aria-hidden
              />
              <Input
                type="search"
                className="pl-9"
                placeholder="Ciudad, provincia, país o etiqueta"
                value={filtros.q}
                onChange={(e) => filtrar({ q: e.target.value })}
              />
            </div>
          </Campo>
          <Campo etiqueta="Tipo">
            <Select value={filtros.tipo} onChange={(e) => filtrar({ tipo: e.target.value })}>
              <option value="">Todos</option>
              <option value="CIUDAD">Ciudad</option>
              <option value="FRONTERA">Paso de frontera</option>
            </Select>
          </Campo>
          <Campo etiqueta="País">
            <Select value={filtros.pais} onChange={(e) => filtrar({ pais: e.target.value })}>
              <option value="">Todos</option>
              {datos?.paises.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </Select>
          </Campo>
          <Campo etiqueta="Estado">
            <Select value={filtros.estado} onChange={(e) => filtrar({ estado: e.target.value })}>
              <option value="">Todos</option>
              <option value="ACTIVAS">Activas</option>
              <option value="INACTIVAS">Inactivas</option>
            </Select>
          </Campo>
          <Campo etiqueta="Ubicación">
            <Select value={filtros.ubicacion} onChange={(e) => filtrar({ ubicacion: e.target.value })}>
              <option value="">Todas</option>
              <option value="CON">Ubicadas en el mapa</option>
              <option value="SIN">Sin ubicar</option>
            </Select>
          </Campo>
          <Campo etiqueta="Etiqueta">
            <Select value={filtros.etiqueta} onChange={(e) => filtrar({ etiqueta: e.target.value })}>
              <option value="">Todas</option>
              {enUso.data?.map((x) => (
                <option key={x.nombre} value={x.nombre}>
                  {x.nombre} ({x.localidades})
                </option>
              ))}
            </Select>
          </Campo>
          {conFiltros && (
            <div className="sm:col-span-2 lg:col-span-5">
              <Button size="sm" variant="ghost" onClick={() => filtrar(SIN_FILTROS)}>
                Quitar filtros
              </Button>
            </div>
          )}
        </div>
        {consulta.isLoading && <Cargando />}
        {consulta.error && (
          <div className="p-4">
            <Aviso tono="no">{mensajeDeError(consulta.error)}</Aviso>
          </div>
        )}
        {datos && datos.total === 0 && (
          <Vacio>
            {conFiltros ? "Ninguna localidad coincide con los filtros." : "No hay localidades registradas."}
          </Vacio>
        )}
        {datos && datos.total > 0 && (
          <Table>
            <thead>
              <tr>
                <Th>Localidad</Th>
                <Th>Tipo</Th>
                <Th>Provincia o departamento</Th>
                <Th>País</Th>
                <Th>Ubicación</Th>
                <Th>Estado</Th>
                {editable && <Th className="text-right">Acciones</Th>}
              </tr>
            </thead>
            <tbody>
              {datos.items.map((l) => (
                <tr key={l.id} className={l.activo ? undefined : "text-muted-foreground"}>
                  <Td className="font-medium">
                    {l.ciudad}
                    {l.etiquetas.length > 0 && (
                      <span className="mt-1 flex flex-wrap gap-1">
                        {l.etiquetas.map((x) => (
                          <Badge key={x} variant="neutro" className="font-normal">
                            {x}
                          </Badge>
                        ))}
                      </span>
                    )}
                  </Td>
                  <Td>{l.tipo === "FRONTERA" ? <Badge variant="info">Paso de frontera</Badge> : "Ciudad"}</Td>
                  <Td>{l.provincia}</Td>
                  <Td>{l.pais}</Td>
                  <Td className="whitespace-nowrap">
                    {l.latitud != null && l.longitud != null ? (
                      <span className="flex items-center gap-1 font-mono text-xs">
                        <MapPinIcon className="size-3.5 text-muted-foreground" aria-hidden />
                        {textoCoordenadas(l.latitud, l.longitud)}
                      </span>
                    ) : (
                      <span className="text-xs text-alerta-texto">Sin ubicar</span>
                    )}
                  </Td>
                  <Td>
                    <EstadoActivo activo={l.activo} motivo={l.motivoEstado} />
                  </Td>
                  {editable && (
                    <Td className="text-right whitespace-nowrap">
                      <BotonIcono icono={PencilIcon} etiqueta={`Editar ${l.ciudad}`} onClick={() => setEdicion(l)} />
                      <BotonEstado
                        ruta={`/localidades/${l.id}/estado`}
                        activo={l.activo}
                        nombre={`la localidad ${l.ciudad}`}
                      />
                    </Td>
                  )}
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        {datos && datos.total > 0 && (
          <Paginacion
            pagina={datos.pagina}
            paginas={datos.paginas}
            total={datos.total}
            tamano={datos.tamano}
            cargando={consulta.isFetching}
            alCambiarPagina={setPagina}
            alCambiarTamano={(t) => {
              setTamano(t);
              setPagina(1);
            }}
          />
        )}
      </Seccion>
      <aside className="flex flex-col gap-3 rounded-md border bg-card p-4 text-sm">
        <h2 className="font-semibold">Dónde se usan</h2>
        <p className="text-muted-foreground">
          <strong className="text-foreground">Solicitud:</strong> el origen y el destino se eligen de esta lista. Si hay
          una ruta autorizada entre las dos ciudades, la cotización parte de ella.
        </p>
        <p className="text-muted-foreground">
          <strong className="text-foreground">Rutas:</strong> cada ruta une dos localidades; el servicio es
          internacional cuando los países son distintos.
        </p>
        <p className="text-muted-foreground">
          <strong className="text-foreground">Pasos de frontera:</strong> se agregan como paradas de la ruta; de ahí
          sale la frontera de las rutas internacionales.
        </p>
        <p className="text-muted-foreground">
          Una localidad desactivada deja de ofrecerse; las solicitudes y rutas que ya la usan la conservan.
        </p>
      </aside>
      {edicion && (
        <FormularioLocalidad localidad={edicion === "nueva" ? null : edicion} alCerrar={() => setEdicion(null)} />
      )}
    </div>
  );
}

// Latitud y longitud llegan como texto con coma o punto; vacías = sin ubicar.
const coordenada = (min: number, max: number, nombre: string) =>
  v.pipe(
    v.string(),
    v.trim(),
    v.check((x) => {
      if (!x) return true;
      const n = Number(x.replace(",", "."));
      return Number.isFinite(n) && n >= min && n <= max;
    }, `${nombre} entre ${min} y ${max}`),
  );
const aNumero = (x: string) => (x.trim() ? Number(x.trim().replace(",", ".")) : null);

const Esquema = v.pipe(
  v.object({
    ciudad: v.pipe(obligatorio(80), conLetras("La ciudad debe contener letras")),
    provincia: v.pipe(obligatorio(80), conLetras("La provincia debe contener letras")),
    pais: v.pipe(obligatorio(60), conLetras("El país debe contener letras")),
    tipo: v.picklist(["CIUDAD", "FRONTERA"]),
    latitud: coordenada(-90, 90, "Latitud"),
    longitud: coordenada(-180, 180, "Longitud"),
  }),
  v.forward(
    v.partialCheck(
      [["latitud"], ["longitud"]],
      (d) => !d.latitud.trim() === !d.longitud.trim(),
      "Indique latitud y longitud juntas",
    ),
    ["longitud"],
  ),
);
type Datos = v.InferOutput<typeof Esquema>;

type Encontrado = { nombre: string; latitud: number; longitud: number };

/**
 * Alta o edición de una localidad, con su ubicación en el mapa: se busca por nombre en
 * OpenStreetMap, se hace clic en el mapa o se escriben las coordenadas. Desde el formulario
 * de rutas se abre con el nombre ya escrito (inicial) y alGuardar recibe la localidad creada.
 */
export function FormularioLocalidad({
  localidad,
  inicial,
  alCerrar,
  alGuardar,
}: {
  localidad: Localidad | null;
  inicial?: Partial<Datos>;
  alCerrar: () => void;
  alGuardar?: (l: Localidad) => void;
}) {
  const form = useForm<Datos>({
    resolver: valibotResolver(Esquema),
    criteriaMode: "all",
    defaultValues: {
      ciudad: localidad?.ciudad ?? "",
      provincia: localidad?.provincia ?? "",
      pais: localidad?.pais ?? "Ecuador",
      tipo: localidad?.tipo ?? "CIUDAD",
      latitud: localidad?.latitud?.toString() ?? "",
      longitud: localidad?.longitud?.toString() ?? "",
      ...inicial,
    },
  });
  // Etiquetas libres: lo que hay en el lugar (hotel, gasolinera…).
  const [etiquetas, setEtiquetas] = useState<string[]>(localidad?.etiquetas ?? []);
  const enUso = useEtiquetasEnUso();
  const sugeridas = [...(enUso.data ?? []).map((x) => x.nombre), ...ETIQUETAS_HABITUALES].filter(
    (x, i, todas) => todas.findIndex((y) => y.toLowerCase() === x.toLowerCase()) === i,
  );
  const accion = useAccion(async (d: Datos) => {
    const cuerpo = { ...d, latitud: aNumero(d.latitud), longitud: aNumero(d.longitud), etiquetas };
    const guardada = localidad
      ? await api.put<Localidad>(`/localidades/${localidad.id}`, cuerpo)
      : await api.post<Localidad>("/localidades", cuerpo);
    alGuardar?.(guardada);
  }, alCerrar);
  const e = form.formState.errors;

  const [ciudad, provincia, pais, tipo, latitud, longitud] = form.watch([
    "ciudad",
    "provincia",
    "pais",
    "tipo",
    "latitud",
    "longitud",
  ]);
  const lat = aNumero(latitud);
  const lon = aNumero(longitud);
  const ubicada = lat != null && lon != null && Number.isFinite(lat) && Number.isFinite(lon);
  const fijar = (la: number, lo: number) => {
    form.setValue("latitud", la.toFixed(6), { shouldValidate: true });
    form.setValue("longitud", lo.toFixed(6), { shouldValidate: true });
  };

  // Lo que se busca sale del nombre, la provincia y el país hasta que se escribe otra cosa.
  const [consulta, setConsulta] = useState<string | null>(null);
  const sugerida = ciudad.trim() ? [ciudad, provincia, pais].filter((x) => x.trim()).join(", ") : "";
  const textoBusqueda = consulta ?? sugerida;
  const [aviso, setAviso] = useState<string | null>(null);
  const [encontrados, setEncontrados] = useState<Encontrado[] | null>(null);
  const buscar = useMutation({
    mutationFn: (q: string) => api.get<Encontrado[]>(`/geocodificacion?q=${encodeURIComponent(q)}`),
    onSuccess: (lista) => {
      setEncontrados(lista);
      // El primero queda marcado; si hay más, se puede elegir otro de la lista.
      if (lista[0]) fijar(lista[0].latitud, lista[0].longitud);
    },
  });
  const iniciarBusqueda = () => {
    const q = textoBusqueda.trim();
    setEncontrados(null);
    if (q.length < 3) {
      setAviso("Escriba el nombre del lugar (al menos 3 letras) para buscarlo en el mapa.");
      return;
    }
    setAviso(null);
    buscar.mutate(q);
  };

  return (
    <DialogoFormulario
      abierto
      onOpenChange={(a) => !a && alCerrar()}
      titulo={localidad ? `Editar ${localidad.ciudad}` : "Nueva localidad"}
      descripcion="Las solicitudes y rutas ya registradas conservan el nombre con que se guardaron."
      enviando={accion.enviando}
      error={accion.error}
      onSubmit={form.handleSubmit((d) => accion.ejecutar(d))}
    >
      <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
        <Campo etiqueta="Nombre" error={e.ciudad?.message}>
          <Input {...form.register("ciudad")} aria-invalid={!!e.ciudad} />
        </Campo>
        <Campo etiqueta="Tipo">
          <Select {...form.register("tipo")}>
            <option value="CIUDAD">Ciudad</option>
            <option value="FRONTERA">Paso de frontera</option>
          </Select>
        </Campo>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Provincia o departamento" error={e.provincia?.message}>
          <Input {...form.register("provincia")} aria-invalid={!!e.provincia} />
        </Campo>
        <Campo etiqueta="País" error={e.pais?.message}>
          <Input {...form.register("pais")} list="paises" aria-invalid={!!e.pais} />
          <datalist id="paises">
            <option value="Ecuador" />
            <option value="Colombia" />
            <option value="Perú" />
          </datalist>
        </Campo>
      </div>

      <CampoEtiquetas
        etiqueta="Etiquetas"
        valor={etiquetas}
        onCambio={setEtiquetas}
        sugerencias={sugeridas}
        ayuda="Qué hay en el lugar: hotel, gasolinera, báscula… Sirve para buscarla y para elegir paradas."
      />

      <fieldset className="flex flex-col gap-3 rounded-md border p-3">
        <legend className="px-1 text-[13px] font-medium text-muted-foreground">Ubicación en el mapa</legend>
        <div className="flex flex-col gap-1.5">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <SearchIcon
                className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground"
                aria-hidden
              />
              <Input
                type="search"
                className="pl-9"
                aria-label="Lugar a buscar en el mapa"
                placeholder="Ciudad, provincia, país"
                value={textoBusqueda}
                onChange={(ev) => setConsulta(ev.target.value)}
                onKeyDown={(ev) => {
                  // Enter busca el lugar; no guarda el formulario.
                  if (ev.key === "Enter") {
                    ev.preventDefault();
                    iniciarBusqueda();
                  }
                }}
              />
            </div>
            <Button type="button" variant="outline" disabled={buscar.isPending} onClick={iniciarBusqueda}>
              {buscar.isPending ? "Buscando…" : "Buscar en el mapa"}
            </Button>
          </div>
          <span className="text-xs text-muted-foreground">
            O haga clic en el mapa para marcar el punto, o escriba las coordenadas.
          </span>
        </div>
        {aviso && <Aviso tono="info">{aviso}</Aviso>}
        {buscar.error && <Aviso tono="no">{mensajeDeError(buscar.error)}</Aviso>}
        {encontrados && encontrados.length === 0 && (
          <Aviso>No se encontró «{textoBusqueda}» en OpenStreetMap: marque el punto en el mapa.</Aviso>
        )}
        {encontrados && encontrados.length > 1 && (
          <ul aria-label="Lugares encontrados" className="flex flex-col divide-y rounded-md border text-sm">
            {encontrados.map((x) => (
              <li key={`${x.latitud},${x.longitud}`}>
                <button
                  type="button"
                  className={cn(
                    "w-full px-3 py-2 text-left hover:bg-muted",
                    lat === Number(x.latitud.toFixed(6)) && lon === Number(x.longitud.toFixed(6)) && "bg-muted",
                  )}
                  onClick={() => fijar(x.latitud, x.longitud)}
                >
                  {x.nombre}
                </button>
              </li>
            ))}
          </ul>
        )}
        <MapaDiferido
          etiqueta={`Ubicación de ${ciudad || "la localidad"}; haga clic para marcarla`}
          className="h-64"
          puntos={
            ubicada
              ? [
                  {
                    id: "elegido",
                    latitud: lat,
                    longitud: lon,
                    etiqueta: ciudad || "Ubicación",
                    tipo: tipo === "FRONTERA" ? "frontera" : "elegido",
                  },
                ]
              : []
          }
          alElegir={fijar}
        />
        <div className="grid items-start gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <Campo etiqueta="Latitud" error={e.latitud?.message}>
            <Input
              inputMode="decimal"
              negativo
              {...form.register("latitud")}
              placeholder="-0,9677"
              aria-invalid={!!e.latitud}
            />
          </Campo>
          <Campo etiqueta="Longitud" error={e.longitud?.message}>
            <Input
              inputMode="decimal"
              negativo
              {...form.register("longitud")}
              placeholder="-80,7089"
              aria-invalid={!!e.longitud}
            />
          </Campo>
          {ubicada && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="sm:mt-6"
              onClick={() => {
                form.setValue("latitud", "");
                form.setValue("longitud", "", { shouldValidate: form.formState.isSubmitted });
              }}
            >
              Quitar ubicación
            </Button>
          )}
        </div>
      </fieldset>
    </DialogoFormulario>
  );
}
