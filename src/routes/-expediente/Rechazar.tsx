import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { api, mensajeDeError } from "@/api/cliente";
import { Aviso, Campo } from "@/components/comunes";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/input";
import { errorMotivo } from "@/lib/esquemas";

/** Rechazo de la solicitud: el motivo es obligatorio y queda con usuario y fecha (R11). */
export function Rechazar({ expedienteId, texto = "Rechazar solicitud" }: { expedienteId: number; texto?: string }) {
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const rechazar = useMutation({
    mutationFn: () => api.post(`/expedientes/${expedienteId}/rechazo`, { motivo: motivo.trim() }),
    onSuccess: () => setAbierto(false),
    onError: (e) => setError(mensajeDeError(e)),
  });

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button variant="outline">{texto}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Rechazar la solicitud</DialogTitle>
        <DialogDescription>El expediente queda Rechazado con este motivo, su usuario y la fecha.</DialogDescription>
        <form
          className="mt-4 flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            const problema = errorMotivo(motivo);
            setError(problema ?? null);
            if (!problema) rechazar.mutate();
          }}
        >
          <Campo etiqueta="Motivo" error={error ?? undefined}>
            <Textarea
              value={motivo}
              onChange={(e) => {
                setMotivo(e.target.value);
                setError(null);
              }}
              placeholder="No hay unidad con habilitación CAN disponible para la fecha"
              aria-invalid={!!error}
            />
          </Campo>
          {rechazar.error && !error && <Aviso tono="no">{mensajeDeError(rechazar.error)}</Aviso>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setAbierto(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="destructive" disabled={rechazar.isPending}>
              Rechazar
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
