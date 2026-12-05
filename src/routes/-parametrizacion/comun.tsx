import { useMutation, useQuery } from "@tanstack/react-query";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { FileTextIcon, PowerIcon, PowerOffIcon } from "lucide-react";
import type * as React from "react";
import { useEffect, useState } from "react";
import * as v from "valibot";
import { api, mensajeDeError } from "@/api/cliente";
import { BotonIcono } from "@/components/BotonIcono";
import { Aviso, Campo, Cargando } from "@/components/comunes";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CardDescription, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import { Table, Td, Th } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { errorMotivo } from "@/lib/esquemas";
import { aDecimal, fecha, hoyEcuador } from "@/lib/formato";
import { esFechaReal } from "@/lib/validaciones";
import type { DocumentoDelTitular, EstadoCalificacion, EstadoDocumento, ResumenDocumentos } from "./tipos";

// ---------- Validación de formularios (todo llega como texto y se convierte al enviar) ----------

export const obligatorio = (max = 160) =>
  v.pipe(v.string(), v.trim(), v.minLength(1, "Obligatorio"), v.maxLength(max, `Máximo ${max} caracteres`));
export const opcional = (max = 160) => v.pipe(v.string(), v.trim(), v.maxLength(max, `Máximo ${max} caracteres`));
export const enteroOpcional = v.pipe(v.string(), v.trim(), v.regex(/^\d*$/, "Número entero sin decimales"));
export const medidaOpcional = v.pipe(
  v.string(),
  v.check((s) => {
    const n = aDecimal(s);
    return n == null || /^\d+(\.\d{1,4})?$/.test(n);
  }, "Número con hasta 4 decimales"),
);

export const entero = (s: string) => (s.trim() ? Number(s.trim()) : null);
export const nulo = (s: string) => (s.trim() ? s.trim() : null);

// ---------- Acciones ----------

/** Mutación con su mensaje de error en español. Al terminar, el cache global refresca las listas. */
/**
 * Las listas que cargan sus opciones después del formulario pierden el valor inicial del
 * select; se vuelve a aplicar cuando las opciones llegan.
 */
export function useValorAlCargarOpciones(aplicar: () => void, opcionesListas: boolean) {
  useEffect(() => {
    if (opcionesListas) aplicar();
  }, [opcionesListas]);
}

export function useAccion<T>(fn: (datos: T) => Promise<unknown>, alTerminar?: () => void) {
  const [error, setError] = useState<string | null>(null);
  const m = useMutation({
    mutationFn: fn,
    onMutate: () => setError(null),
    onSuccess: () => alTerminar?.(),
    onError: (e) => setError(mensajeDeError(e)),
  });
  return { ejecutar: m.mutate, enviando: m.isPending, error, limpiar: () => setError(null) };
}

// ---------- Presentación ----------

/**
 * Pestañas superiores de una sección que agrupa varias tablas (p. ej. Vehículos: tipos, unidades
 * y documentos). La elegida queda en la dirección (?sub=) para enlazarla y conservarla al recargar.
 */
export function Subpestanas({
  etiqueta,
  pestanas,
}: {
  etiqueta: string;
  pestanas: { id: string; etiqueta: string; contenido: React.ReactNode }[];
}) {
  const { sub } = useSearch({ from: "/parametrizacion" });
  const navigate = useNavigate({ from: "/parametrizacion" });
  const activa = pestanas.find((p) => p.id === sub)?.id ?? pestanas[0]?.id;
  return (
    <Tabs value={activa} onValueChange={(id) => navigate({ search: (prev) => ({ ...prev, sub: id }), replace: true })}>
      <TabsList aria-label={etiqueta}>
        {pestanas.map((p) => (
          <TabsTrigger key={p.id} value={p.id}>
            {p.etiqueta}
          </TabsTrigger>
        ))}
      </TabsList>
      {pestanas.map((p) => (
        <TabsContent key={p.id} value={p.id}>
          {p.contenido}
        </TabsContent>
      ))}
    </Tabs>
  );
}

export function Seccion({
  titulo,
  descripcion,
  acciones,
  children,
}: {
  titulo: string;
  descripcion?: string;
  acciones?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-md border bg-card">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b p-4">
        <div className="flex flex-col gap-1">
          <CardTitle>{titulo}</CardTitle>
          {descripcion && <CardDescription>{descripcion}</CardDescription>}
        </div>
        {acciones && <div className="flex flex-wrap gap-2">{acciones}</div>}
      </div>
      {children}
    </section>
  );
}

export function Vacio({ children }: { children: React.ReactNode }) {
  return <p className="px-4 py-8 text-center text-sm text-muted-foreground">{children}</p>;
}

export function SinDato() {
  return <span className="text-muted-foreground">Sin dato</span>;
}

export function EstadoActivo({ activo, motivo }: { activo: boolean; motivo?: string | null }) {
  return (
    <Badge variant={activo ? "ok" : "neutro"} title={!activo && motivo ? `Motivo: ${motivo}` : undefined}>
      {activo ? "Activo" : "Inactivo"}
    </Badge>
  );
}

const RESUMEN = {
  VIGENTES: ["ok", "Vigentes"],
  POR_REVISAR: ["alerta", "Por revisar"],
  VENCIDOS: ["no", "Vencidos"],
} as const;

export function ResumenDocs({ resumen }: { resumen: ResumenDocumentos }) {
  const [variante, texto] = RESUMEN[resumen];
  return <Badge variant={variante}>{texto}</Badge>;
}

const ESTADO_DOC = {
  VIGENTE: ["ok", "Vigente"],
  POR_VENCER: ["alerta", "Por vencer"],
  VENCIDO: ["no", "Vencido"],
  FALTANTE: ["neutro", "Sin registrar"],
  SIN_FECHA: ["alerta", "Sin fecha"],
} as const;

export function EstadoDoc({ estado }: { estado: EstadoDocumento }) {
  const [variante, texto] = ESTADO_DOC[estado];
  return <Badge variant={variante}>{texto}</Badge>;
}

const CALIFICACION = {
  APROBADO: ["ok", "Aprobado"],
  EN_CALIFICACION: ["alerta", "En calificación"],
  SUSPENDIDO: ["no", "Suspendido"],
} as const;

export const TEXTO_CALIFICACION = {
  APROBADO: "Aprobado",
  EN_CALIFICACION: "En calificación",
  SUSPENDIDO: "Suspendido",
};

export function Calificacion({ estado }: { estado: EstadoCalificacion }) {
  const [variante, texto] = CALIFICACION[estado];
  return <Badge variant={variante}>{texto}</Badge>;
}

export function Flota({ flota }: { flota: { tipo: "PROPIO" | "TERCERO"; razonSocial: string } }) {
  return flota.tipo === "PROPIO" ? <>Propia</> : <>Tercero · {flota.razonSocial}</>;
}

// ---------- Diálogos ----------

/** Diálogo con un formulario: título, campos, error de la API y botones Guardar / Cancelar. */
export function DialogoFormulario({
  abierto,
  onOpenChange,
  titulo,
  descripcion,
  onSubmit,
  enviando,
  error,
  textoGuardar = "Guardar",
  children,
}: {
  abierto: boolean;
  onOpenChange: (abierto: boolean) => void;
  titulo: string;
  descripcion?: string;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  enviando: boolean;
  error: string | null;
  textoGuardar?: string;
  children: React.ReactNode;
}) {
  return (
    <Dialog open={abierto} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle>{titulo}</DialogTitle>
        {descripcion && <DialogDescription>{descripcion}</DialogDescription>}
        <form onSubmit={onSubmit} className="mt-5 flex flex-col gap-4" noValidate>
          {children}
          {error && <Aviso tono="no">{error}</Aviso>}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={enviando}>
              {enviando ? "Guardando…" : textoGuardar}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Nada se borra: se desactiva (o reactiva) con motivo; la API guarda usuario y fecha. */
export function BotonEstado({ ruta, activo, nombre }: { ruta: string; activo: boolean; nombre: string }) {
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const accion = useAccion(
    (m: string) => api.post(ruta, { activo: !activo, motivo: m }),
    () => {
      setAbierto(false);
      setMotivo("");
    },
  );
  return (
    <>
      <BotonIcono
        icono={activo ? PowerOffIcon : PowerIcon}
        etiqueta={`${activo ? "Desactivar" : "Activar"} ${nombre}`}
        peligro={activo}
        onClick={() => {
          accion.limpiar();
          setAbierto(true);
        }}
      />
      <DialogoFormulario
        abierto={abierto}
        onOpenChange={setAbierto}
        titulo={`${activo ? "Desactivar" : "Activar"} ${nombre}`}
        descripcion={
          activo
            ? "No se borra: deja de usarse en solicitudes nuevas y queda en la auditoría."
            : "Vuelve a estar disponible para solicitudes nuevas."
        }
        enviando={accion.enviando}
        error={accion.error}
        textoGuardar={activo ? "Desactivar" : "Activar"}
        onSubmit={(e) => {
          e.preventDefault();
          if (!errorMotivo(motivo)) accion.ejecutar(motivo.trim());
        }}
      >
        <Campo etiqueta="Motivo" error={errorMotivo(motivo)}>
          <Textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} autoFocus />
        </Campo>
      </DialogoFormulario>
    </>
  );
}

type Titular = { clase: "unidades" | "choferes" | "transportistas"; id: number; nombre: string };

const CAMPO_TITULAR = { unidades: "unidadId", choferes: "choferId", transportistas: "transportistaId" } as const;

/** Documentos obligatorios de una unidad, chofer o transportista, con su estado y registro o renovación. */
export function BotonDocumentos({ titular, editable }: { titular: Titular; editable: boolean }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <BotonIcono icono={FileTextIcon} etiqueta={`Documentos de ${titular.nombre}`} onClick={() => setAbierto(true)} />
      <Dialog open={abierto} onOpenChange={setAbierto}>
        <DialogContent className="w-[min(860px,calc(100vw-2rem))]">
          <DialogTitle>Documentos · {titular.nombre}</DialogTitle>
          <DialogDescription>
            Un documento obligatorio vencido deja {titular.clase === "choferes" ? "al chofer" : "la unidad"} como No
            cumple en la verificación. Los marcados «solo internacional» se exigen en rutas internacionales.
          </DialogDescription>
          {abierto && <ListaDocumentos titular={titular} editable={editable} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

function ListaDocumentos({ titular, editable }: { titular: Titular; editable: boolean }) {
  const consulta = useQuery({
    queryKey: ["documentos", titular.clase, titular.id],
    queryFn: () => api.get<DocumentoDelTitular[]>(`/${titular.clase}/${titular.id}/documentos`),
  });
  const [editando, setEditando] = useState<number | null>(null);

  if (consulta.isLoading) return <Cargando />;
  if (consulta.error) return <Aviso tono="no">{mensajeDeError(consulta.error)}</Aviso>;
  const docs = consulta.data ?? [];
  if (!docs.length) return <Vacio>No hay tipos de documento configurados.</Vacio>;

  return (
    <div className="mt-4">
      <Table>
        <thead>
          <tr>
            <Th>Documento</Th>
            <Th>Número</Th>
            <Th>Vence</Th>
            <Th>Estado</Th>
            <Th>Archivo</Th>
            {editable && <Th className="text-right">Acciones</Th>}
          </tr>
        </thead>
        <tbody>
          {docs.map((d) =>
            editando === d.tipo.id ? (
              <FilaEdicionDocumento key={d.tipo.id} titular={titular} doc={d} alTerminar={() => setEditando(null)} />
            ) : (
              <tr key={d.tipo.id}>
                <Td>
                  {d.tipo.nombre}
                  <div className="text-xs text-muted-foreground">
                    {d.tipo.obligatorio ? "Obligatorio" : "Opcional"}
                    {d.tipo.soloInternacional && " · solo internacional"}
                  </div>
                </Td>
                <Td className="font-mono text-[13px]">{d.documento?.numero ?? "—"}</Td>
                <Td>{d.tipo.conVencimiento ? fecha(d.documento?.vence) : "No vence"}</Td>
                <Td>
                  <EstadoDoc estado={d.estado} />
                </Td>
                <Td>
                  <ArchivoDocumento doc={d} editable={editable} />
                </Td>
                {editable && (
                  <Td className="text-right">
                    <Button size="sm" variant="outline" onClick={() => setEditando(d.tipo.id)}>
                      {d.documento ? "Renovar" : "Registrar"}
                    </Button>
                  </Td>
                )}
              </tr>
            ),
          )}
        </tbody>
      </Table>
    </div>
  );
}

/** Archivo del documento (R31): descarga y, si el rol edita, subida de un PDF o imagen que reemplaza al anterior. */
function ArchivoDocumento({ doc, editable }: { doc: DocumentoDelTitular; editable: boolean }) {
  const documento = doc.documento;
  const subir = useAccion((archivo: File) => api.subir(`/documentos/${documento?.id}/archivo`, archivo));
  const [errorDescarga, setErrorDescarga] = useState<string | null>(null);
  if (!documento) return <span className="text-xs text-muted-foreground">Registre el documento primero</span>;
  return (
    <div className="flex flex-col items-start gap-1">
      {documento.tieneArchivo ? (
        <Button
          size="sm"
          variant="link"
          aria-label={`Descargar ${doc.tipo.nombre}`}
          onClick={() =>
            api
              .descargar(`/documentos/${documento.id}/archivo`, documento.archivoNombre ?? doc.tipo.nombre)
              .catch((e) => setErrorDescarga(mensajeDeError(e)))
          }
        >
          {documento.archivoNombre ?? "Descargar"}
        </Button>
      ) : (
        <span className="text-xs text-muted-foreground">Sin archivo</span>
      )}
      {editable && (
        <label className="cursor-pointer text-xs font-medium text-[#1F5F8B] hover:underline">
          {subir.enviando ? "Subiendo…" : documento.tieneArchivo ? "Reemplazar archivo" : "Subir archivo"}
          <input
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
            className="sr-only"
            aria-label={`Subir archivo de ${doc.tipo.nombre}`}
            disabled={subir.enviando}
            onChange={(e) => {
              const archivo = e.target.files?.[0];
              if (archivo) subir.ejecutar(archivo);
              e.target.value = "";
            }}
          />
        </label>
      )}
      {(subir.error || errorDescarga) && (
        <span className="text-xs text-destructive">{subir.error ?? errorDescarga}</span>
      )}
    </div>
  );
}

function FilaEdicionDocumento({
  titular,
  doc,
  alTerminar,
}: {
  titular: Titular;
  doc: DocumentoDelTitular;
  alTerminar: () => void;
}) {
  const [numero, setNumero] = useState(doc.documento?.numero ?? "");
  const [vence, setVence] = useState(doc.documento?.vence ?? "");
  const accion = useAccion(
    () =>
      api.put("/documentos", {
        tipoDocumentoId: doc.tipo.id,
        [CAMPO_TITULAR[titular.clase]]: titular.id,
        numero: numero.trim() || null,
        vence: doc.tipo.conVencimiento ? vence || null : null,
      }),
    alTerminar,
  );
  const errorFecha = !doc.tipo.conVencimiento
    ? undefined
    : !vence
      ? "Indique la fecha"
      : esFechaReal(vence)
        ? undefined
        : "Fecha inválida";
  const faltaFecha = !!errorFecha;
  return (
    <tr className="bg-muted/60">
      <Td>{doc.tipo.nombre}</Td>
      <Td>
        <Input
          aria-label={`Número de ${doc.tipo.nombre}`}
          value={numero}
          onChange={(e) => setNumero(e.target.value)}
          className="h-9"
        />
      </Td>
      <Td>
        {doc.tipo.conVencimiento ? (
          <>
            <Input
              type="date"
              aria-label={`Vencimiento de ${doc.tipo.nombre}`}
              min={hoyEcuador()}
              value={vence}
              onChange={(e) => setVence(e.target.value)}
              aria-invalid={faltaFecha}
              className="h-9"
            />
            {errorFecha && <p className="mt-1 text-xs text-destructive">{errorFecha}</p>}
          </>
        ) : (
          "No vence"
        )}
      </Td>
      <Td colSpan={3}>
        <div className="flex flex-wrap justify-end gap-2">
          <Button size="sm" variant="outline" onClick={alTerminar}>
            Cancelar
          </Button>
          <Button size="sm" disabled={faltaFecha || accion.enviando} onClick={() => accion.ejecutar(undefined)}>
            Guardar
          </Button>
        </div>
        {accion.error && <p className="mt-1 text-right text-xs text-destructive">{accion.error}</p>}
      </Td>
    </tr>
  );
}
