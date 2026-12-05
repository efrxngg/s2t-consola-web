import { valibotResolver } from "@hookform/resolvers/valibot";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeftRightIcon, HistoryIcon, PaperclipIcon, SearchIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import * as v from "valibot";
import { api, ErrorApi, mensajeDeError } from "@/api/cliente";
import {
  type ClaseCarga,
  type Cliente,
  clasesParaElegir,
  type Expediente,
  type Localidad,
  type RutaReciente,
  type RutaSugerida,
} from "@/api/tipos";
import { Aviso, Campo } from "@/components/comunes";
import { DialogoMapaRuta } from "@/components/mapa/DialogoMapaRuta";
import { SelectorLocalidad, useLocalidades } from "@/components/SelectorLocalidad";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { rango } from "@/lib/esquemas";
import { aDecimal, CANALES, hoyEcuador } from "@/lib/formato";
import { cn } from "@/lib/utils";
import {
  esFechaReal,
  esIdentificacionTributaria,
  esNombrePersona,
  esTelefono,
  normalizarTexto,
  sumarDias,
  tieneLetras,
} from "@/lib/validaciones";

const obligatorio = (msg = "Obligatorio") => v.pipe(v.string(), v.trim(), v.minLength(1, msg));
const numeroPositivo = (msg: string) =>
  v.pipe(
    v.string(),
    v.check((x) => {
      const n = aDecimal(x);
      return n != null && /^\d+(\.\d+)?$/.test(n) && Number(n) > 0;
    }, msg),
  );
const numeroOpcional = v.pipe(
  v.string(),
  v.check((x) => {
    const n = aDecimal(x);
    return n == null || /^\d+(\.\d+)?$/.test(n);
  }, "Escriba solo el número"),
);

// R03: no se guarda sin tipo de carga, tonelaje, volumen, origen, destino y fecha.
const EsquemaBase = v.object({
  tipoCliente: v.picklist(["registrado", "nuevo"]),
  clienteId: v.nullable(v.number()),
  razonSocial: v.string(),
  identificacion: v.string(),
  contacto: v.string(),
  telefono: v.string(),
  correo: v.string(),
  direccion: v.string(),
  canal: v.picklist(["CORREO", "TELEFONO", "WHATSAPP", "PORTAL"]),
  // Nulo hasta que se elija, si no sale de los países de origen y destino.
  servicio: v.nullable(v.picklist(["NACIONAL", "INTERNACIONAL"])),
  // Origen y destino: localidad del catálogo (id) o ciudad escrita que no está en él (id null).
  origenId: v.nullable(v.number()),
  origen: v.string(),
  destinoId: v.nullable(v.number()),
  destino: v.string(),
  // Punto elegido en el mapa para una ciudad que no está en el catálogo.
  origenPunto: v.nullable(v.object({ latitud: v.number(), longitud: v.number() })),
  destinoPunto: v.nullable(v.object({ latitud: v.number(), longitud: v.number() })),
  exportador: v.string(),
  direccionCargue: v.string(),
  direccionEntrega: v.string(),
  fechaCargue: v.pipe(
    v.string(),
    v.minLength(1, "Indique la fecha estimada de cargue"),
    v.check(esFechaReal, "Fecha de cargue inválida"),
  ),
  tipoCarga: v.pipe(
    obligatorio("Describa el tipo de carga"),
    v.maxLength(160, "Máximo 160 caracteres"),
    v.check(tieneLetras, "El tipo de carga debe contener letras"),
  ),
  claseCarga: obligatorio("Elija la clase de carga"),
  pesoKg: v.pipe(numeroPositivo("Indique el tonelaje en kg"), rango({ mayorQue: 0, max: 100000 }, "El peso")),
  volumenM3: v.pipe(numeroPositivo("Indique el volumen en m³"), rango({ mayorQue: 0, max: 500 }, "El volumen")),
  bultos: v.string(),
  valorMercancia: v.pipe(numeroOpcional, rango({ mayorQue: 0 }, "El valor")),
  requiereCustodia: v.boolean(),
  condiciones: v.string(),
});

const esquemaSolicitud = (fechaOriginal?: string) =>
  v.pipe(
    EsquemaBase,
    v.forward(
      v.partialCheck(
        [["origenId"], ["origen"]],
        (d) => d.origenId != null || d.origen.trim() !== "",
        "Indique el origen",
      ),
      ["origen"],
    ),
    v.forward(
      v.partialCheck(
        [["destinoId"], ["destino"]],
        (d) => d.destinoId != null || d.destino.trim() !== "",
        "Indique el destino",
      ),
      ["destino"],
    ),
    v.forward(
      v.partialCheck(
        [["tipoCliente"], ["clienteId"]],
        (d) => d.tipoCliente === "nuevo" || d.clienteId != null,
        "Busque y elija un cliente registrado",
      ),
      ["clienteId"],
    ),
    v.forward(
      v.partialCheck(
        [["tipoCliente"], ["razonSocial"]],
        (d) => d.tipoCliente === "registrado" || d.razonSocial.trim() !== "",
        "Obligatorio",
      ),
      ["razonSocial"],
    ),
    v.forward(
      v.partialCheck(
        [["tipoCliente"], ["razonSocial"]],
        (d) => d.tipoCliente === "registrado" || tieneLetras(d.razonSocial),
        "La razón social debe contener letras",
      ),
      ["razonSocial"],
    ),
    v.forward(
      v.partialCheck(
        [["tipoCliente"], ["identificacion"]],
        (d) => d.tipoCliente === "registrado" || d.identificacion.trim() !== "",
        "Obligatorio",
      ),
      ["identificacion"],
    ),
    v.forward(
      v.partialCheck(
        [["tipoCliente"], ["identificacion"]],
        (d) => d.tipoCliente === "registrado" || esIdentificacionTributaria(d.identificacion.trim()),
        "Identificación inválida: use 5 a 20 letras, números o guiones; un RUC o cédula ecuatoriana debe ser válido",
      ),
      ["identificacion"],
    ),
    v.forward(
      v.partialCheck(
        [["tipoCliente"], ["contacto"]],
        (d) => d.tipoCliente === "registrado" || d.contacto.trim() !== "",
        "Obligatorio",
      ),
      ["contacto"],
    ),
    v.forward(
      v.partialCheck(
        [["tipoCliente"], ["contacto"]],
        (d) => d.tipoCliente === "registrado" || esNombrePersona(d.contacto.trim()),
        "Ingrese un nombre válido, sin números",
      ),
      ["contacto"],
    ),
    v.forward(
      v.partialCheck(
        [["tipoCliente"], ["telefono"]],
        (d) => d.tipoCliente === "registrado" || d.telefono.trim() !== "",
        "Obligatorio",
      ),
      ["telefono"],
    ),
    v.forward(
      v.partialCheck(
        [["tipoCliente"], ["telefono"]],
        (d) => d.tipoCliente === "registrado" || esTelefono(d.telefono.trim()),
        "Teléfono inválido: 7 a 15 dígitos",
      ),
      ["telefono"],
    ),
    v.forward(
      v.partialCheck(
        [["tipoCliente"], ["correo"]],
        (d) => d.tipoCliente === "registrado" || /^\S+@\S+\.\S+$/.test(d.correo.trim()),
        "Correo inválido",
      ),
      ["correo"],
    ),
    v.forward(
      v.partialCheck(
        [["origenId"], ["origen"], ["destinoId"], ["destino"]],
        (d) => !mismoLugar(d),
        "El origen y el destino no pueden ser el mismo",
      ),
      ["destino"],
    ),
    v.forward(
      v.partialCheck(
        [["fechaCargue"]],
        (d) => d.fechaCargue === fechaOriginal || d.fechaCargue >= hoyEcuador(),
        "La fecha de cargue no puede estar en el pasado",
      ),
      ["fechaCargue"],
    ),
    v.forward(
      v.partialCheck(
        [["fechaCargue"]],
        (d) => d.fechaCargue === fechaOriginal || d.fechaCargue <= sumarDias(hoyEcuador(), 365),
        "La fecha de cargue no puede superar un año desde hoy",
      ),
      ["fechaCargue"],
    ),
  );
type Valores = v.InferOutput<ReturnType<typeof esquemaSolicitud>>;

const mismoLugar = (d: { origenId: number | null; origen: string; destinoId: number | null; destino: string }) =>
  (d.origenId != null && d.origenId === d.destinoId) ||
  (normalizarTexto(d.origen) !== "" && normalizarTexto(d.origen) === normalizarTexto(d.destino));

const vacio = (x: string) => (x.trim() ? x.trim() : null);

type Punto = { latitud: number; longitud: number };
const punto = (latitud?: number | null, longitud?: number | null): Punto | null =>
  latitud != null && longitud != null ? { latitud, longitud } : null;

const sinTildes = (x: string) =>
  x
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim()
    .toLowerCase();

/**
 * País de origen o destino: el de la localidad del catálogo o, si es una ciudad escrita como
 * «Guaranda, Ecuador» (así queda al elegirla en el mapa), el de su texto si es un país conocido.
 */
function paisDe(localidad: Localidad | undefined, texto: string, paises: string[]) {
  if (localidad) return localidad.pais;
  const partes = texto.split(",");
  if (partes.length < 2) return null;
  const ultimo = sinTildes(partes.at(-1) ?? "");
  return paises.find((p) => sinTildes(p) === ultimo) ?? null;
}

/** Con los dos países conocidos el servicio sale de ellos; si falta uno, lo elige el usuario. */
function servicioDeducido(paisOrigen: string | null, paisDestino: string | null) {
  if (!paisOrigen || !paisDestino) return null;
  return sinTildes(paisOrigen) === sinTildes(paisDestino) ? ("NACIONAL" as const) : ("INTERNACIONAL" as const);
}

function aCuerpo(d: Valores) {
  return {
    cliente:
      d.tipoCliente === "registrado"
        ? { id: d.clienteId as number }
        : {
            nuevo: {
              razonSocial: d.razonSocial,
              identificacion: d.identificacion,
              contacto: d.contacto,
              telefono: d.telefono,
              correo: d.correo,
              direccion: vacio(d.direccion),
            },
          },
    canal: d.canal,
    servicio: d.servicio,
    origenId: d.origenId,
    origen: vacio(d.origen),
    origenLatitud: d.origenPunto?.latitud ?? null,
    origenLongitud: d.origenPunto?.longitud ?? null,
    destinoId: d.destinoId,
    destino: vacio(d.destino),
    destinoLatitud: d.destinoPunto?.latitud ?? null,
    destinoLongitud: d.destinoPunto?.longitud ?? null,
    exportador: vacio(d.exportador),
    direccionCargue: vacio(d.direccionCargue),
    direccionEntrega: vacio(d.direccionEntrega),
    fechaCargue: d.fechaCargue,
    tipoCarga: d.tipoCarga,
    claseCarga: d.claseCarga,
    pesoKg: aDecimal(d.pesoKg),
    volumenM3: aDecimal(d.volumenM3),
    bultos: vacio(d.bultos),
    valorMercancia: aDecimal(d.valorMercancia),
    requiereCustodia: d.requiereCustodia,
    condiciones: vacio(d.condiciones),
  };
}

function valoresIniciales(exp?: Expediente): Valores {
  const s = exp?.solicitud;
  const local = (x: string | null | undefined) => (x ? x.replace(".", ",") : "");
  return {
    tipoCliente: "registrado",
    clienteId: exp?.cliente.id ?? null,
    razonSocial: "",
    identificacion: "",
    contacto: "",
    telefono: "",
    correo: "",
    direccion: "",
    canal: s?.canal ?? "CORREO",
    servicio: s?.servicio ?? null,
    origenId: s?.origenId ?? null,
    origen: s?.origen ?? "",
    origenPunto: s && s.origenId == null ? punto(s.origenLatitud, s.origenLongitud) : null,
    destinoId: s?.destinoId ?? null,
    destino: s?.destino ?? "",
    destinoPunto: s && s.destinoId == null ? punto(s.destinoLatitud, s.destinoLongitud) : null,
    exportador: s?.exportador ?? "",
    direccionCargue: s?.direccionCargue ?? "",
    direccionEntrega: s?.direccionEntrega ?? "",
    fechaCargue: s?.fechaCargue ?? "",
    tipoCarga: s?.tipoCarga ?? "",
    claseCarga: s?.claseCarga ?? "",
    pesoKg: local(s?.pesoKg),
    volumenM3: local(s?.volumenM3),
    bultos: s?.bultos ?? "",
    valorMercancia: local(s?.valorMercancia),
    requiereCustodia: s?.requiereCustodia ?? false,
    condiciones: s?.condiciones ?? "",
  };
}

/**
 * Solicitud de cotización: crea el expediente o corrige la solicitud mientras esté en Solicitado.
 * Al guardar entrega el expediente y la acción elegida ("guardar" o "cotizar").
 */
export function FormularioSolicitud({
  expediente,
  onGuardado,
  onCancelar,
}: {
  expediente?: Expediente;
  onGuardado: (exp: Expediente, siguiente: "guardar" | "cotizar") => void;
  onCancelar: () => void;
}) {
  const esquema = useMemo(() => esquemaSolicitud(expediente?.solicitud.fechaCargue), [expediente]);
  const form = useForm<Valores>({
    resolver: valibotResolver(esquema),
    criteriaMode: "all",
    defaultValues: valoresIniciales(expediente),
  });
  const { register, handleSubmit, watch, setValue, formState, setError } = form;
  const errores = formState.errors;
  const [clienteElegido, setClienteElegido] = useState<Cliente | null>(expediente?.cliente ?? null);
  const [busqueda, setBusqueda] = useState("");
  const [archivo, setArchivo] = useState<File | null>(null);
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [siguiente, setSiguiente] = useState<"guardar" | "cotizar">("guardar");

  const tipoCliente = watch("tipoCliente");
  const clienteId = watch("clienteId");
  const [origenId, origen, destinoId, destino] = watch(["origenId", "origen", "destinoId", "destino"]);

  const localidades = useLocalidades();
  const lista = localidades.data ?? [];
  const paises = [...new Set(lista.map((l) => l.pais))];
  const deducido = servicioDeducido(
    paisDe(
      lista.find((l) => l.id === origenId),
      origen,
      paises,
    ),
    paisDe(
      lista.find((l) => l.id === destinoId),
      destino,
      paises,
    ),
  );
  const servicio = deducido ?? watch("servicio");
  const sugerida = useQuery({
    queryKey: ["ruta-sugerida", origenId, destinoId],
    queryFn: () => api.get<RutaSugerida | null>(`/rutas/sugerida?origenId=${origenId}&destinoId=${destinoId}`),
    enabled: origenId != null && destinoId != null,
  });
  const recientes = useQuery({
    queryKey: ["rutas-recientes", clienteId],
    queryFn: () => api.get<RutaReciente[]>(`/clientes/${clienteId}/rutas-recientes`),
    enabled: tipoCliente === "registrado" && clienteId != null,
  });

  // Mapa de la solicitud: se abre con «Ver en el mapa» bajo el origen o el destino.
  const [mapa, setMapa] = useState(false);
  const lugarOrigen = lista.find((l) => l.id === origenId);
  const lugarDestino = lista.find((l) => l.id === destinoId);
  const paradasRuta = (sugerida.data?.intermedioIds ?? [])
    .map((id) => lista.find((l) => l.id === id))
    .filter((l): l is Localidad => !!l);

  const [origenPunto, destinoPunto] = watch(["origenPunto", "destinoPunto"]);
  const fijarLugar = (lado: "origen" | "destino", id: number | null, texto: string, p: Punto | null = null) => {
    setValue(`${lado}Id`, id);
    setValue(lado, texto, { shouldValidate: formState.isSubmitted });
    // El punto solo vale para una ciudad escrita; la del catálogo trae el suyo.
    setValue(`${lado}Punto`, id == null ? p : null);
  };
  const invertir = () => {
    fijarLugar("origen", destinoId, destino, destinoPunto);
    fijarLugar("destino", origenId, origen, origenPunto);
  };

  const clases = useQuery({ queryKey: ["clases-carga"], queryFn: () => api.get<ClaseCarga[]>("/clases-carga") });
  const clientes = useQuery({
    queryKey: ["clientes", busqueda],
    queryFn: () => api.get<Cliente[]>(`/clientes?q=${encodeURIComponent(busqueda)}`),
    enabled: tipoCliente === "registrado" && busqueda.trim().length >= 2,
  });

  async function guardar(d: Valores) {
    setErrorGeneral(null);
    if (!servicio) {
      setErrorGeneral(
        "Indique si el servicio es nacional o internacional: no se reconoce el país de origen o destino.",
      );
      return;
    }
    try {
      const cuerpo = aCuerpo({ ...d, servicio });
      let exp = expediente
        ? await api.put<Expediente>(`/expedientes/${expediente.id}/solicitud`, cuerpo)
        : await api.post<Expediente>("/expedientes", cuerpo);
      if (archivo) {
        await api.subir(`/expedientes/${exp.id}/adjuntos`, archivo);
        exp = await api.get<Expediente>(`/expedientes/${exp.id}`);
      }
      onGuardado(exp, siguiente);
    } catch (e) {
      if (e instanceof ErrorApi && e.campos.length) {
        for (const c of e.campos) {
          const campo = c.campo.replace(/^cliente\.nuevo\./, "") as keyof Valores;
          setError(campo, { message: c.mensaje });
        }
      }
      setErrorGeneral(mensajeDeError(e));
    }
  }

  const alternar = (activo: boolean) =>
    cn(
      "rounded-md border px-3 py-1.5 text-sm",
      activo ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted",
    );

  return (
    <form
      onSubmit={handleSubmit(guardar)}
      noValidate
      className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_340px]"
    >
      <div className="flex flex-col gap-6">
        <Card aria-labelledby="cli-h">
          <CardHeader>
            <CardTitle id="cli-h">Cliente</CardTitle>
            <fieldset className="flex gap-1">
              <legend className="sr-only">Tipo de cliente</legend>
              {(["registrado", "nuevo"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={tipoCliente === t}
                  className={alternar(tipoCliente === t)}
                  onClick={() => setValue("tipoCliente", t)}
                >
                  {t === "registrado" ? "Registrado" : "Nuevo"}
                </button>
              ))}
            </fieldset>
          </CardHeader>

          {tipoCliente === "registrado" ? (
            <div className="flex flex-col gap-3">
              <Campo etiqueta="Buscar cliente" error={errores.clienteId?.message}>
                <div className="relative">
                  <SearchIcon
                    className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground"
                    aria-hidden
                  />
                  <Input
                    type="search"
                    className="pl-9"
                    placeholder="Razón social o identificación"
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                  />
                </div>
              </Campo>
              {busqueda.trim().length >= 2 && (
                <ul className="max-h-48 overflow-y-auto rounded-md border">
                  {clientes.data?.length === 0 && (
                    <li className="px-3 py-2 text-sm text-muted-foreground">
                      Sin resultados. Regístrelo como cliente nuevo.
                    </li>
                  )}
                  {clientes.data?.map((c) => (
                    <li key={c.id}>
                      <button
                        type="button"
                        className="flex w-full justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-muted"
                        onClick={() => {
                          setClienteElegido(c);
                          setValue("clienteId", c.id, { shouldValidate: true });
                          setBusqueda("");
                        }}
                      >
                        <span>{c.razonSocial}</span>
                        <span className="font-mono text-xs text-muted-foreground">{c.identificacion}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {clienteElegido && (
                <dl className="grid gap-3 rounded-md bg-muted p-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-muted-foreground">Cliente</dt>
                    <dd className="font-medium">
                      {clienteElegido.razonSocial}
                      {clienteElegido.estado === "PROSPECTO" && (
                        <span className="ml-2 text-xs text-muted-foreground">Prospecto</span>
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">RUC / NIT</dt>
                    <dd className="font-mono text-sm">{clienteElegido.identificacion}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Teléfono</dt>
                    <dd className="text-sm">{clienteElegido.telefono ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Dirección</dt>
                    <dd className="text-sm">{clienteElegido.direccion ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Correo</dt>
                    <dd className="text-sm">{clienteElegido.correo ?? "—"}</dd>
                  </div>
                </dl>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Campo etiqueta="Razón social" error={errores.razonSocial?.message} className="sm:col-span-2">
                  <Input {...register("razonSocial")} aria-invalid={!!errores.razonSocial} />
                </Campo>
                <Campo etiqueta="RUC / Cédula / NIT" error={errores.identificacion?.message}>
                  <Input {...register("identificacion")} aria-invalid={!!errores.identificacion} />
                </Campo>
                <Campo etiqueta="Contacto" error={errores.contacto?.message}>
                  <Input {...register("contacto")} aria-invalid={!!errores.contacto} />
                </Campo>
                <Campo etiqueta="Teléfono" error={errores.telefono?.message}>
                  <Input type="tel" {...register("telefono")} aria-invalid={!!errores.telefono} />
                </Campo>
                <Campo etiqueta="Correo electrónico" error={errores.correo?.message}>
                  <Input type="email" {...register("correo")} aria-invalid={!!errores.correo} />
                </Campo>
                <Campo etiqueta="Dirección (opcional)" className="sm:col-span-2">
                  <Input {...register("direccion")} />
                </Campo>
              </div>
              <Aviso tono="info">
                El cliente nuevo queda como prospecto. Sus documentos de calificación se piden en el registro de
                cliente.
              </Aviso>
            </div>
          )}
        </Card>

        <Card aria-labelledby="rut-h">
          <CardHeader>
            <div>
              <CardTitle id="rut-h">Ruta</CardTitle>
              <p className="mt-1 text-[13px] text-muted-foreground">
                {deducido
                  ? "El servicio sale de los países de origen y destino."
                  : "Si una ciudad no está en el catálogo ni dice su país, indique el servicio."}
              </p>
            </div>
            <fieldset className="flex gap-1" disabled={!!deducido}>
              <legend className="sr-only">Tipo de servicio</legend>
              {(["NACIONAL", "INTERNACIONAL"] as const).map((x) => (
                <button
                  key={x}
                  type="button"
                  aria-pressed={servicio === x}
                  className={cn(alternar(servicio === x), deducido && servicio !== x && "opacity-50")}
                  onClick={() => setValue("servicio", x)}
                >
                  {x === "NACIONAL" ? "Nacional" : "Internacional"}
                </button>
              ))}
            </fieldset>
          </CardHeader>
          <div className="flex flex-col gap-4">
            {recientes.data && recientes.data.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
                  <HistoryIcon className="size-4" aria-hidden /> Rutas recientes del cliente:
                </span>
                {recientes.data.map((r) => {
                  const activa = r.origenId === origenId && r.destinoId === destinoId;
                  return (
                    <button
                      key={`${r.origenId}-${r.destinoId}`}
                      type="button"
                      aria-pressed={activa}
                      className={cn(
                        "rounded-full border px-3 py-1 text-[13px]",
                        activa ? "border-primary bg-primary/10" : "bg-card hover:bg-muted",
                      )}
                      onClick={() => {
                        fijarLugar("origen", r.origenId, r.origen);
                        fijarLugar("destino", r.destinoId, r.destino);
                      }}
                    >
                      {r.origen.split(",")[0]} → {r.destino.split(",")[0]}
                    </button>
                  );
                })}
              </div>
            )}
            <div className="grid items-start gap-3 sm:grid-cols-[1fr_auto_1fr]">
              <SelectorLocalidad
                etiqueta="Origen"
                valor={{ id: origenId, texto: origen, ...origenPunto }}
                onCambio={(x) => fijarLugar("origen", x.id, x.texto, punto(x.latitud, x.longitud))}
                localidades={lista}
                permitirTexto
                onVerMapa={() => setMapa(true)}
                elegirEnMapa
                error={errores.origen?.message}
                placeholder="Ej.: Manta"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-10 justify-self-center sm:mt-6"
                aria-label="Invertir origen y destino"
                title="Invertir origen y destino"
                onClick={invertir}
              >
                <ArrowLeftRightIcon className="rotate-90 sm:rotate-0" aria-hidden />
              </Button>
              <SelectorLocalidad
                etiqueta="Destino"
                valor={{ id: destinoId, texto: destino, ...destinoPunto }}
                onCambio={(x) => fijarLugar("destino", x.id, x.texto, punto(x.latitud, x.longitud))}
                localidades={lista}
                permitirTexto
                onVerMapa={() => setMapa(true)}
                elegirEnMapa
                error={errores.destino?.message}
                placeholder="Ej.: Cali"
              />
            </div>
            <DialogoMapaRuta
              abierto={mapa}
              alCerrar={() => setMapa(false)}
              origen={lugarOrigen ?? (origenPunto ? { nombre: origen, ...origenPunto } : origen)}
              destino={lugarDestino ?? (destinoPunto ? { nombre: destino, ...destinoPunto } : destino)}
              paradas={paradasRuta}
              ruta={sugerida.data?.nombre}
            />
            <EstadoRuta
              origenId={origenId}
              destinoId={destinoId}
              origen={origen}
              destino={destino}
              sugerida={sugerida.data}
              consultando={sugerida.isFetching}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo etiqueta="Dirección de cargue">
                <Input {...register("direccionCargue")} placeholder="Bodega, calle y referencia" />
              </Campo>
              <Campo etiqueta="Dirección de entrega">
                <Input {...register("direccionEntrega")} placeholder="Bodega, calle y referencia" />
              </Campo>
            </div>
          </div>
        </Card>

        <Card aria-labelledby="car-h">
          <CardHeader>
            <CardTitle id="car-h">Carga</CardTitle>
          </CardHeader>
          <div className="flex flex-col gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo etiqueta="Exportador / remitente">
                <Input {...register("exportador")} />
              </Campo>
              <Campo etiqueta="Fecha estimada de cargue" error={errores.fechaCargue?.message}>
                <Input
                  type="date"
                  min={hoyEcuador()}
                  max={sumarDias(hoyEcuador(), 365)}
                  {...register("fechaCargue")}
                  aria-invalid={!!errores.fechaCargue}
                />
              </Campo>
            </div>

            <div className="rounded-md border border-alerta-borde/60 bg-alerta/40 p-4">
              <p className="mb-3 text-[13px] font-medium text-alerta-texto">
                Con estos datos se verifica si se tiene transportista
              </p>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Campo etiqueta="Tipo de carga" error={errores.tipoCarga?.message} className="lg:col-span-2">
                  <Input
                    {...register("tipoCarga")}
                    placeholder="Pegamentos varios"
                    aria-invalid={!!errores.tipoCarga}
                  />
                </Campo>
                <Campo etiqueta="Clase de carga" error={errores.claseCarga?.message} className="lg:col-span-2">
                  <Select {...register("claseCarga")} aria-invalid={!!errores.claseCarga}>
                    <option value="">Elija…</option>
                    {clasesParaElegir(clases.data, [expediente?.solicitud.claseCarga]).map((c) => (
                      <option key={c.codigo} value={c.codigo}>
                        {c.nombre}
                      </option>
                    ))}
                  </Select>
                </Campo>
                <Campo etiqueta="Tonelaje (peso bruto, kg)" error={errores.pesoKg?.message}>
                  <Input
                    inputMode="decimal"
                    {...register("pesoKg")}
                    placeholder="2.743,39"
                    aria-invalid={!!errores.pesoKg}
                  />
                </Campo>
                <Campo etiqueta="Volumen (m³)" error={errores.volumenM3?.message}>
                  <Input
                    inputMode="decimal"
                    {...register("volumenM3")}
                    placeholder="42"
                    aria-invalid={!!errores.volumenM3}
                  />
                </Campo>
                <Campo etiqueta="Bultos" className="lg:col-span-2">
                  <Input {...register("bultos")} placeholder="138 cajas" />
                </Campo>
              </div>
            </div>

            <div className="grid items-end gap-4 sm:grid-cols-2">
              <Campo etiqueta="Valor de la mercancía (USD)" error={errores.valorMercancia?.message}>
                <Input inputMode="decimal" {...register("valorMercancia")} placeholder="49.905,14" />
              </Campo>
              <label className="flex h-10 items-center gap-2 text-sm">
                <input type="checkbox" className="size-4 accent-primary" {...register("requiereCustodia")} />
                Requiere custodia
              </label>
            </div>
            <Campo etiqueta="Condiciones especiales">
              <Textarea {...register("condiciones")} placeholder="Mercancía frágil. No apilar más de 3 niveles." />
            </Campo>
          </div>
        </Card>

        <Card aria-labelledby="adj-h">
          <CardTitle id="adj-h" className="mb-4">
            Respaldo de la solicitud
          </CardTitle>
          <fieldset className="mb-4 flex flex-wrap gap-4">
            <legend className="mb-2 text-[13px] text-muted-foreground">Canal por el que llegó</legend>
            {Object.entries(CANALES).map(([valor, texto]) => (
              <label key={valor} className="flex items-center gap-2 text-sm">
                <input type="radio" value={valor} className="size-4 accent-primary" {...register("canal")} />
                {texto}
              </label>
            ))}
          </fieldset>
          <label className="flex cursor-pointer items-center gap-3 rounded-md border border-dashed border-input bg-muted/50 p-4 text-sm hover:bg-muted">
            <PaperclipIcon className="size-5" aria-hidden />
            <span className="flex-1">
              {archivo ? archivo.name : "Adjuntar el correo del cliente (PDF o .eml)"}
              {expediente && !archivo && expediente.adjuntos.length > 0 && (
                <span className="block text-xs text-muted-foreground">
                  Ya tiene {expediente.adjuntos.length} adjunto(s); este se suma.
                </span>
              )}
            </span>
            <input
              type="file"
              accept=".pdf,.eml,application/pdf,message/rfc822"
              className="sr-only"
              onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
            />
          </label>
        </Card>
      </div>

      <aside className="flex flex-col gap-4">
        <Card>
          <CardTitle className="mb-3">Qué sigue</CardTitle>
          <ol className="flex flex-col gap-3 text-sm">
            {[
              "Se arma la cotización con la ruta autorizada, el tipo de vehículo y la tarifa.",
              "Con el tonelaje y el tipo de carga se revisa si hay vehículo y chofer que cumplan.",
              "Si se cumple, Operaciones o Gerencia aprueba la solicitud.",
            ].map((t, i) => (
              <li key={t} className="flex gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">
                  {i + 2}
                </span>
                {t}
              </li>
            ))}
          </ol>
        </Card>
        {servicio && (
          <Aviso tono="info" titulo={servicio === "INTERNACIONAL" ? "Ruta internacional" : "Ruta nacional"}>
            {servicio === "INTERNACIONAL"
              ? "Se pedirá habilitación CAN para el vehículo y la cotización va con IVA 0 %."
              : "El IVA nacional lo fija Contabilidad; si no está definido, la cotización no se podrá enviar."}
          </Aviso>
        )}
        {errorGeneral && <Aviso tono="no">{errorGeneral}</Aviso>}
        <div className="flex flex-col gap-2">
          <Button
            type="submit"
            variant="accent"
            size="lg"
            disabled={formState.isSubmitting}
            onClick={() => setSiguiente("cotizar")}
          >
            Guardar y cotizar
          </Button>
          <Button
            type="submit"
            variant="outline"
            disabled={formState.isSubmitting}
            onClick={() => setSiguiente("guardar")}
          >
            Guardar
          </Button>
          <Button type="button" variant="ghost" onClick={onCancelar}>
            Cancelar
          </Button>
        </div>
      </aside>
    </form>
  );
}

/** Lo que pasará con la ruta en la cotización, según el origen y el destino elegidos. */
function EstadoRuta({
  origenId,
  destinoId,
  origen,
  destino,
  sugerida,
  consultando,
}: {
  origenId: number | null;
  destinoId: number | null;
  origen: string;
  destino: string;
  sugerida: RutaSugerida | null | undefined;
  consultando: boolean;
}) {
  if (!origen.trim() || !destino.trim()) return null;
  if (origenId == null || destinoId == null) {
    const cual = origenId == null ? origen : destino;
    return (
      <Aviso titulo="Se cotizará como ruta especial">
        «{cual}» no está en el catálogo de localidades. La cotización necesitará la aprobación de Gerencia.
      </Aviso>
    );
  }
  if (sugerida === undefined) {
    return consultando ? <p className="text-sm text-muted-foreground">Buscando ruta autorizada…</p> : null;
  }
  if (!sugerida) {
    return (
      <Aviso titulo="Sin ruta autorizada entre estas ciudades">
        Se cotizará como ruta especial con aprobación de Gerencia.
      </Aviso>
    );
  }
  const detalle = [
    sugerida.servicio === "INTERNACIONAL" ? "Internacional" : "Nacional",
    sugerida.frontera && `frontera ${sugerida.frontera}`,
    sugerida.transitoDias != null && `${sugerida.transitoDias} días de tránsito`,
    sugerida.distanciaKm != null && `${sugerida.distanciaKm} km`,
  ].filter(Boolean);
  return (
    <Aviso tono="ok" titulo={`Ruta autorizada: ${sugerida.nombre}`}>
      <span>{sugerida.tramos.join(" → ")}</span>
      <span>{detalle.join(" · ")}</span>
    </Aviso>
  );
}
