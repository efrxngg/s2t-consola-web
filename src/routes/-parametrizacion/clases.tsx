import { useState } from "react";
import { api, mensajeDeError } from "@/api/cliente";
import type { ClaseCarga } from "@/api/tipos";
import { Aviso, Campo, Cargando, Mono } from "@/components/comunes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, Td, Th } from "@/components/ui/table";
import { BotonEstado, DialogoFormulario, EstadoActivo, Seccion, useAccion, Vacio } from "./comun";
import { useClasesCarga } from "./vehiculos";

/**
 * Clases de carga: las que se eligen en la solicitud y que limitan qué tipo de vehículo y qué
 * regla de chofer aplican. El código sale del nombre al crearla y no cambia.
 */
export function PestanaClasesCarga({ editable }: { editable: boolean }) {
  const clases = useClasesCarga();
  const [edicion, setEdicion] = useState<ClaseCarga | "nueva" | null>(null);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
      <Seccion
        titulo="Clases de carga"
        descripcion="Se eligen en la solicitud y limitan los tipos de vehículo y las reglas de chofer que aplican"
        acciones={
          editable && (
            <Button size="sm" variant="outline" onClick={() => setEdicion("nueva")}>
              Agregar clase
            </Button>
          )
        }
      >
        {clases.isLoading && <Cargando />}
        {clases.error && (
          <div className="p-4">
            <Aviso tono="no">{mensajeDeError(clases.error)}</Aviso>
          </div>
        )}
        {clases.data && !clases.data.length && <Vacio>No hay clases de carga.</Vacio>}
        {clases.data && clases.data.length > 0 && (
          <Table>
            <thead>
              <tr>
                <Th>Clase</Th>
                <Th>Código</Th>
                <Th>Estado</Th>
                {editable && <Th className="text-right">Acciones</Th>}
              </tr>
            </thead>
            <tbody>
              {clases.data.map((c) => (
                <tr key={c.codigo} className={c.activo ? undefined : "text-muted-foreground"}>
                  <Td className="font-medium">{c.nombre}</Td>
                  <Td>
                    <Mono>{c.codigo}</Mono>
                  </Td>
                  <Td>
                    <EstadoActivo activo={c.activo} motivo={c.motivoEstado} />
                  </Td>
                  {editable && (
                    <Td className="text-right whitespace-nowrap">
                      <Button size="sm" variant="ghost" aria-label={`Editar ${c.nombre}`} onClick={() => setEdicion(c)}>
                        Editar
                      </Button>
                      <BotonEstado
                        ruta={`/clases-carga/${c.codigo}/estado`}
                        activo={c.activo}
                        nombre={`la clase ${c.nombre}`}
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
          <strong className="text-foreground">Solicitud:</strong> la clase de la carga que se cotiza.
        </p>
        <p className="text-muted-foreground">
          <strong className="text-foreground">Tipos de vehículo:</strong> qué clases puede llevar cada uno.
        </p>
        <p className="text-muted-foreground">
          <strong className="text-foreground">Reglas de chofer:</strong> licencia y documentos según la clase (por
          ejemplo, E1 para carga peligrosa).
        </p>
        <p className="text-muted-foreground">Una clase desactivada deja de ofrecerse; lo que ya la usa la conserva.</p>
      </aside>
      {edicion && <FormularioClase clase={edicion === "nueva" ? null : edicion} alCerrar={() => setEdicion(null)} />}
    </div>
  );
}

function FormularioClase({ clase, alCerrar }: { clase: ClaseCarga | null; alCerrar: () => void }) {
  const [nombre, setNombre] = useState(clase?.nombre ?? "");
  const [error, setError] = useState<string | null>(null);
  const accion = useAccion(
    (n: string) =>
      clase ? api.put(`/clases-carga/${clase.codigo}`, { nombre: n }) : api.post("/clases-carga", { nombre: n }),
    alCerrar,
  );
  return (
    <DialogoFormulario
      abierto
      onOpenChange={(a) => !a && alCerrar()}
      titulo={clase ? `Editar ${clase.nombre}` : "Nueva clase de carga"}
      descripcion={
        clase
          ? `El código ${clase.codigo} no cambia: lo usan las solicitudes, los tipos de vehículo y las reglas.`
          : "El código se arma con el nombre (sin tildes, en mayúsculas) y no cambia después."
      }
      enviando={accion.enviando}
      error={accion.error}
      onSubmit={(e) => {
        e.preventDefault();
        if (!nombre.trim()) return setError("Escriba el nombre de la clase");
        setError(null);
        accion.ejecutar(nombre.trim());
      }}
    >
      <Campo etiqueta="Nombre" error={error ?? undefined}>
        <Input value={nombre} onChange={(e) => setNombre(e.target.value)} aria-invalid={!!error} maxLength={60} />
      </Campo>
    </DialogoFormulario>
  );
}
