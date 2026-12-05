import { useQuery } from "@tanstack/react-query";
import { PencilIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { api, mensajeDeError } from "@/api/cliente";
import type { AjustesOferta, CondicionPago } from "@/api/tipos";
import { BotonIcono } from "@/components/BotonIcono";
import { Aviso, Campo, Cargando, Mono } from "@/components/comunes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, Td, Th } from "@/components/ui/table";
import { errorNumero } from "@/lib/esquemas";
import { aDecimal } from "@/lib/formato";
import { BotonEstado, DialogoFormulario, EstadoActivo, Seccion, Subpestanas, useAccion, Vacio } from "./comun";

export function useCondicionesPago() {
  return useQuery({ queryKey: ["condiciones-pago"], queryFn: () => api.get<CondicionPago[]>("/condiciones-pago") });
}

/** Plazo en palabras: «Contado» para 0 días, «30 días» para crédito. */
export const plazo = (dias: number) => (dias === 0 ? "Sin crédito" : `${dias} días`);

/**
 * Condiciones comerciales que fija Gerencia: las formas de pago que se ofrecen (con su recargo
 * financiero y el código del SRI para la factura) y cuánto puede durar una oferta.
 */
export function PestanaCondiciones({ editable }: { editable: boolean }) {
  return (
    <Subpestanas
      etiqueta="Condiciones comerciales"
      pestanas={[
        { id: "pago", etiqueta: "Formas de pago", contenido: <TablaCondicionesPago editable={editable} /> },
        { id: "vigencia", etiqueta: "Vigencia de ofertas", contenido: <VigenciaOfertas editable={editable} /> },
      ]}
    />
  );
}

function TablaCondicionesPago({ editable }: { editable: boolean }) {
  const condiciones = useCondicionesPago();
  const [edicion, setEdicion] = useState<CondicionPago | "nueva" | null>(null);
  return (
    <div className="flex flex-col gap-6">
      <Seccion
        titulo="Formas de pago"
        descripcion="Las que Comercial ofrece en la cotización; las de crédito, solo a los clientes que las tengan autorizadas"
        acciones={
          editable && (
            <Button size="sm" variant="outline" onClick={() => setEdicion("nueva")}>
              Agregar forma de pago
            </Button>
          )
        }
      >
        {condiciones.isLoading && <Cargando />}
        {condiciones.error && (
          <div className="p-4">
            <Aviso tono="no">{mensajeDeError(condiciones.error)}</Aviso>
          </div>
        )}
        {condiciones.data && !condiciones.data.length && <Vacio>No hay formas de pago.</Vacio>}
        {condiciones.data && condiciones.data.length > 0 && (
          <Table>
            <thead>
              <tr>
                <Th>Forma de pago</Th>
                <Th>Plazo</Th>
                <Th>Recargo financiero</Th>
                <Th>Código SRI</Th>
                <Th>Estado</Th>
                {editable && <Th className="text-right">Acciones</Th>}
              </tr>
            </thead>
            <tbody>
              {condiciones.data.map((c) => (
                <tr key={c.id} className={c.activo ? undefined : "text-muted-foreground"}>
                  <Td className="font-medium">{c.nombre}</Td>
                  <Td>{plazo(c.dias)}</Td>
                  <Td>{c.recargoPorcentaje ? `${c.recargoPorcentaje.replace(".", ",")} %` : "—"}</Td>
                  <Td>{c.codigoSri ? <Mono>{c.codigoSri}</Mono> : "—"}</Td>
                  <Td>
                    <EstadoActivo activo={c.activo} motivo={c.motivoEstado} />
                  </Td>
                  {editable && (
                    <Td className="text-right whitespace-nowrap">
                      <BotonIcono icono={PencilIcon} etiqueta={`Editar ${c.nombre}`} onClick={() => setEdicion(c)} />
                      <BotonEstado
                        ruta={`/condiciones-pago/${c.id}/estado`}
                        activo={c.activo}
                        nombre={`la forma de pago ${c.nombre}`}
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
        <h2 className="font-semibold">Cómo se aplican</h2>
        <p className="text-muted-foreground">
          <strong className="text-foreground">Sin crédito</strong> (contado o anticipo): valen para todos los clientes.
        </p>
        <p className="text-muted-foreground">
          <strong className="text-foreground">Con crédito:</strong> solo para los clientes que la tengan autorizada en
          su ficha. Una ruta también puede admitir solo algunas.
        </p>
        <p className="text-muted-foreground">
          Fuera de eso se puede ofrecer, pero la cotización pasa por la aprobación de Gerencia. El recargo financiero se
          suma al subtotal.
        </p>
      </aside>
      {edicion && (
        <FormularioCondicion condicion={edicion === "nueva" ? null : edicion} alCerrar={() => setEdicion(null)} />
      )}
    </div>
  );
}

function FormularioCondicion({ condicion, alCerrar }: { condicion: CondicionPago | null; alCerrar: () => void }) {
  const [nombre, setNombre] = useState(condicion?.nombre ?? "");
  const [dias, setDias] = useState(String(condicion?.dias ?? 0));
  const [recargo, setRecargo] = useState(condicion?.recargoPorcentaje?.replace(".", ",") ?? "");
  const [codigoSri, setCodigoSri] = useState(condicion?.codigoSri ?? "20");
  const [error, setError] = useState<string | null>(null);
  const errorRecargo = errorNumero(recargo, { min: 0, max: 100 }, "El recargo");
  const errorSri = codigoSri.trim() && !/^\d{2}$/.test(codigoSri.trim()) ? "Dos dígitos" : undefined;
  const accion = useAccion(
    (cuerpo: Record<string, unknown>) =>
      condicion ? api.put(`/condiciones-pago/${condicion.id}`, cuerpo) : api.post("/condiciones-pago", cuerpo),
    alCerrar,
  );
  return (
    <DialogoFormulario
      abierto
      onOpenChange={(a) => !a && alCerrar()}
      titulo={condicion ? `Editar ${condicion.nombre}` : "Nueva forma de pago"}
      descripcion="Las cotizaciones ya guardadas conservan la forma de pago con que se ofrecieron."
      enviando={accion.enviando}
      error={accion.error}
      onSubmit={(e) => {
        e.preventDefault();
        if (!nombre.trim()) return setError("Escriba el nombre");
        if (!/^\d+$/.test(dias.trim())) return setError("Los días de plazo son un número entero desde 0");
        setError(null);
        if (errorRecargo || errorSri) return;
        accion.ejecutar({
          nombre: nombre.trim(),
          dias: Number(dias),
          recargoPorcentaje: aDecimal(recargo),
          codigoSri: codigoSri.trim() || null,
        });
      }}
    >
      <Campo etiqueta="Nombre" error={error ?? undefined}>
        <Input
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          maxLength={60}
          placeholder="Crédito 45 días"
        />
      </Campo>
      <div className="grid gap-4 sm:grid-cols-3">
        <Campo etiqueta="Días de crédito" ayuda="0 = contado o anticipo">
          <Input inputMode="numeric" value={dias} onChange={(e) => setDias(e.target.value)} />
        </Campo>
        <Campo etiqueta="Recargo financiero (%)" ayuda="Opcional, sobre el subtotal" error={errorRecargo}>
          <Input
            inputMode="decimal"
            value={recargo}
            onChange={(e) => setRecargo(e.target.value)}
            aria-invalid={!!errorRecargo}
          />
        </Campo>
        <Campo etiqueta="Código SRI" ayuda="Forma de pago en la factura" error={errorSri}>
          <Input
            inputMode="numeric"
            value={codigoSri}
            onChange={(e) => setCodigoSri(e.target.value)}
            maxLength={2}
            aria-invalid={!!errorSri}
          />
        </Campo>
      </div>
    </DialogoFormulario>
  );
}

function VigenciaOfertas({ editable }: { editable: boolean }) {
  const ajustes = useQuery({
    queryKey: ["ofertas", "vigencia"],
    queryFn: () => api.get<AjustesOferta>("/ofertas/vigencia"),
  });
  const [porDefecto, setPorDefecto] = useState("");
  const [maxima, setMaxima] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);
  useEffect(() => {
    if (ajustes.data) {
      setPorDefecto(String(ajustes.data.vigenciaPorDefecto));
      setMaxima(String(ajustes.data.vigenciaMaxima));
    }
  }, [ajustes.data]);
  const errorDefecto =
    errorNumero(porDefecto, { min: 1, entero: true }, "La vigencia") ?? (porDefecto.trim() ? undefined : "Obligatorio");
  const errorMaxima =
    errorNumero(maxima, { min: 1, entero: true }, "La vigencia") ??
    (maxima.trim()
      ? !errorDefecto && Number(porDefecto) > Number(maxima)
        ? "La vigencia sugerida no puede superar la máxima"
        : undefined
      : "Obligatorio");
  const guardar = useAccion(
    (d: AjustesOferta) => api.put("/ofertas/vigencia", d),
    () => setAviso("Vigencia guardada."),
  );
  return (
    <Seccion titulo="Vigencia de las ofertas" descripcion="Cuántos días tiene el cliente para aceptar una cotización">
      <form
        className="flex flex-col gap-4 p-4"
        onSubmit={(e) => {
          e.preventDefault();
          setAviso(null);
          if (errorDefecto || errorMaxima) return;
          guardar.ejecutar({ vigenciaPorDefecto: Number(porDefecto), vigenciaMaxima: Number(maxima) });
        }}
      >
        {ajustes.isLoading && <Cargando />}
        <div className="grid max-w-xl gap-4 sm:grid-cols-2">
          <Campo etiqueta="Sugerida (días)" ayuda="La que se propone en una cotización nueva" error={errorDefecto}>
            <Input
              inputMode="numeric"
              disabled={!editable}
              value={porDefecto}
              onChange={(e) => setPorDefecto(e.target.value)}
            />
          </Campo>
          <Campo etiqueta="Máxima (días)" ayuda="Comercial no puede ofrecer más" error={errorMaxima}>
            <Input
              inputMode="numeric"
              disabled={!editable}
              value={maxima}
              onChange={(e) => setMaxima(e.target.value)}
            />
          </Campo>
        </div>
        <p className="max-w-xl text-sm text-muted-foreground">
          Además, una oferta nunca dura más que la ruta o la tarifa con que se cotiza: si vencen antes, ese es el tope.
        </p>
        {guardar.error && <Aviso tono="no">{guardar.error}</Aviso>}
        {aviso && <Aviso tono="ok">{aviso}</Aviso>}
        {editable && (
          <div>
            <Button type="submit" disabled={guardar.enviando}>
              Guardar
            </Button>
          </div>
        )}
      </form>
    </Seccion>
  );
}
