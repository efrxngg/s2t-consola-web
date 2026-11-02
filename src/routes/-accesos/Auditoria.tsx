import { TablaAuditoria } from "@/components/TablaAuditoria";
import { useUsuarios } from "./tipos";

/** Auditoría completa: los dos dominios (parámetros y expedientes), con su antes y después. */
export function PestanaAuditoria() {
  const usuarios = useUsuarios();
  return (
    <TablaAuditoria
      ruta="/auditoria"
      titulo="Auditoría"
      descripcion="Quién y cuándo cambió qué, en parámetros y en expedientes, con el registro antes y después."
      conDominio
      usuarios={usuarios.data}
      entidades={[
        "expediente",
        "cliente",
        "usuario",
        "rol",
        "permiso",
        "localidad",
        "ruta",
        "tarifa",
        "impuesto",
        "clase_carga",
        "transportista",
        "tipo_vehiculo",
        "unidad",
        "chofer",
        "tipo_documento",
        "regla_chofer",
        "documento",
      ]}
    />
  );
}
