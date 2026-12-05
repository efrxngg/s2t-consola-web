import { useEffect, useState } from "react";
import { mensajeDeError } from "@/api/cliente";
import { Aviso, Campo } from "@/components/comunes";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { esFechaReal } from "@/lib/validaciones";
import type { DocumentoCliente } from "./tipos";

/** Número y vencimiento de un documento del cliente; el archivo se sube aparte desde la tabla. */
export function DialogoDocumento({
  fila,
  onCerrar,
  onGuardar,
}: {
  fila: DocumentoCliente | null;
  onCerrar: () => void;
  onGuardar: (datos: { tipoDocumentoId: number; numero: string | null; vence: string | null }) => Promise<unknown>;
}) {
  const [numero, setNumero] = useState("");
  const [vence, setVence] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    setNumero(fila?.documento?.numero ?? "");
    setVence(fila?.documento?.vence ?? "");
    setError(null);
  }, [fila]);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (!fila) return;
    if (fila.tipo.conVencimiento && !vence) return setError("Indique la fecha de vencimiento");
    if (fila.tipo.conVencimiento && !esFechaReal(vence)) return setError("Fecha de vencimiento inválida");
    setGuardando(true);
    try {
      await onGuardar({
        tipoDocumentoId: fila.tipo.id,
        numero: numero.trim() || null,
        vence: fila.tipo.conVencimiento ? vence : null,
      });
      onCerrar();
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Dialog open={fila != null} onOpenChange={(abierto) => !abierto && onCerrar()}>
      <DialogContent>
        <DialogTitle>{fila?.tipo.nombre}</DialogTitle>
        <DialogDescription>
          {fila?.tipo.conVencimiento
            ? `Se avisa ${fila.tipo.diasAlerta} días antes de que venza.`
            : "Este documento no tiene vencimiento."}
        </DialogDescription>
        <form onSubmit={guardar} noValidate className="mt-4 flex flex-col gap-4">
          <Campo etiqueta="Número o referencia (opcional)">
            <Input value={numero} onChange={(e) => setNumero(e.target.value)} />
          </Campo>
          {fila?.tipo.conVencimiento && (
            <Campo etiqueta="Vence">
              <Input
                type="date"
                value={vence}
                onChange={(e) => setVence(e.target.value)}
                aria-invalid={!!error && !esFechaReal(vence)}
              />
            </Campo>
          )}
          {error && <Aviso tono="no">{error}</Aviso>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onCerrar}>
              Cancelar
            </Button>
            <Button type="submit" disabled={guardando}>
              {guardando ? "Guardando…" : "Guardar"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
