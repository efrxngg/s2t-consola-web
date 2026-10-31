import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Aviso, EncabezadoPagina } from "@/components/comunes";
import { useSesion } from "@/hooks/sesion";
import { Pasos } from "./-expediente/Pasos";
import { FormularioSolicitud } from "./-solicitud/FormularioSolicitud";

export const Route = createFileRoute("/solicitudes/nueva")({ component: NuevaSolicitud });

function NuevaSolicitud() {
  const navigate = useNavigate();
  const { sesion, puede } = useSesion();
  if (sesion && !puede("solicitud.crear")) return <Aviso tono="info">Su rol no registra solicitudes.</Aviso>;

  return (
    <>
      <EncabezadoPagina antetitulo="Nueva solicitud" titulo="Solicitud de cotización">
        Al guardar se abre el expediente con su número EXP-AAAA-NNNN en estado Solicitado.
      </EncabezadoPagina>
      <Pasos actual="solicitud" />
      <FormularioSolicitud
        onCancelar={() => navigate({ to: "/" })}
        onGuardado={(exp, siguiente) =>
          navigate({
            to: siguiente === "cotizar" ? "/expedientes/$id/cotizacion" : "/expedientes/$id",
            params: { id: String(exp.id) },
          })
        }
      />
    </>
  );
}
