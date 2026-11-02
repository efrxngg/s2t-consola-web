import { valibotResolver } from "@hookform/resolvers/valibot";
import { useQuery } from "@tanstack/react-query";
import { SearchIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import * as v from "valibot";
import { api, mensajeDeError } from "@/api/cliente";
import type { Localidad } from "@/api/tipos";
import { Aviso, Campo, Cargando } from "@/components/comunes";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Table, Td, Th } from "@/components/ui/table";
import { BotonEstado, DialogoFormulario, EstadoActivo, obligatorio, Seccion, useAccion, Vacio } from "./comun";

const sinTildes = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/** Catálogo de localidades: de aquí se eligen el origen y el destino de solicitudes y rutas. */
export function PestanaLocalidades({ editable }: { editable: boolean }) {
  const localidades = useQuery({ queryKey: ["localidades"], queryFn: () => api.get<Localidad[]>("/localidades") });
  const [edicion, setEdicion] = useState<Localidad | "nueva" | null>(null);
  const [busqueda, setBusqueda] = useState("");

  const filtradas = useMemo(() => {
    const q = sinTildes(busqueda.trim());
    return (localidades.data ?? []).filter((l) => !q || sinTildes(`${l.ciudad} ${l.provincia} ${l.pais}`).includes(q));
  }, [localidades.data, busqueda]);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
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
        <div className="border-b p-4">
          <div className="relative max-w-sm">
            <SearchIcon
              className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground"
              aria-hidden
            />
            <Input
              type="search"
              className="pl-9"
              aria-label="Buscar localidad"
              placeholder="Ciudad, provincia o país"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>
        </div>
        {localidades.isLoading && <Cargando />}
        {localidades.error && (
          <div className="p-4">
            <Aviso tono="no">{mensajeDeError(localidades.error)}</Aviso>
          </div>
        )}
        {localidades.data && !filtradas.length && (
          <Vacio>
            {busqueda ? `Ninguna localidad coincide con «${busqueda}».` : "No hay localidades registradas."}
          </Vacio>
        )}
        {filtradas.length > 0 && (
          <Table>
            <thead>
              <tr>
                <Th>Localidad</Th>
                <Th>Tipo</Th>
                <Th>Provincia o departamento</Th>
                <Th>País</Th>
                <Th>Estado</Th>
                {editable && <Th className="sr-only">Acciones</Th>}
              </tr>
            </thead>
            <tbody>
              {filtradas.map((l) => (
                <tr key={l.id} className={l.activo ? undefined : "text-muted-foreground"}>
                  <Td className="font-medium">{l.ciudad}</Td>
                  <Td>{l.tipo === "FRONTERA" ? <Badge variant="info">Paso de frontera</Badge> : "Ciudad"}</Td>
                  <Td>{l.provincia}</Td>
                  <Td>{l.pais}</Td>
                  <Td>
                    <EstadoActivo activo={l.activo} motivo={l.motivoEstado} />
                  </Td>
                  {editable && (
                    <Td className="text-right whitespace-nowrap">
                      <Button size="sm" variant="ghost" aria-label={`Editar ${l.ciudad}`} onClick={() => setEdicion(l)}>
                        Editar
                      </Button>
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

const Esquema = v.object({
  ciudad: obligatorio(80),
  provincia: obligatorio(80),
  pais: obligatorio(60),
  tipo: v.picklist(["CIUDAD", "FRONTERA"]),
});
type Datos = v.InferOutput<typeof Esquema>;

/**
 * Alta o edición de una localidad. Desde el formulario de rutas se abre con el nombre ya
 * escrito (inicial) y alGuardar recibe la localidad creada para dejarla elegida.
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
    defaultValues: {
      ciudad: localidad?.ciudad ?? "",
      provincia: localidad?.provincia ?? "",
      pais: localidad?.pais ?? "Ecuador",
      tipo: localidad?.tipo ?? "CIUDAD",
      ...inicial,
    },
  });
  const accion = useAccion(async (d: Datos) => {
    const guardada = localidad
      ? await api.put<Localidad>(`/localidades/${localidad.id}`, d)
      : await api.post<Localidad>("/localidades", d);
    alGuardar?.(guardada);
  }, alCerrar);
  const e = form.formState.errors;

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
    </DialogoFormulario>
  );
}
