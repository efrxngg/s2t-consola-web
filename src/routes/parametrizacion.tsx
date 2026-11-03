import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  Building2Icon,
  CoinsIcon,
  FileTextIcon,
  HistoryIcon,
  MapPinIcon,
  PackageIcon,
  RouteIcon,
  TruckIcon,
  UsersIcon,
  WalletIcon,
} from "lucide-react";
import type * as React from "react";
import * as v from "valibot";
import { Aviso, Cargando, EncabezadoPagina } from "@/components/comunes";
import { MenuSecciones, type Seccion } from "@/components/MenuSecciones";
import { TablaAuditoria } from "@/components/TablaAuditoria";
import { TabsContent } from "@/components/ui/tabs";
import { useSesion } from "@/hooks/sesion";
import { PestanaChoferes } from "./-parametrizacion/choferes";
import { PestanaClasesCarga } from "./-parametrizacion/clases";
import { PestanaCondiciones } from "./-parametrizacion/condiciones";
import { TablaTiposDocumento } from "./-parametrizacion/documentos";
import { PestanaLocalidades } from "./-parametrizacion/localidades";
import { PestanaRutas } from "./-parametrizacion/rutas";
import { PestanaTarifas } from "./-parametrizacion/tarifas";
import { PestanaTransportistas } from "./-parametrizacion/transportistas";
import { PestanaVehiculos } from "./-parametrizacion/vehiculos";

// En el orden en que se configuran: cada sección usa lo de las anteriores.
const PESTANAS = [
  "localidades",
  "rutas",
  "tarifas",
  "condiciones",
  "clases",
  "transportistas",
  "vehiculos",
  "choferes",
  "documentos-cliente",
  "auditoria",
] as const;
type Pestana = (typeof PESTANAS)[number];

export const Route = createFileRoute("/parametrizacion")({
  // sub: la pestaña interna de las secciones que agrupan varias tablas (ver Subpestanas).
  validateSearch: v.object({ pestana: v.optional(v.picklist(PESTANAS)), sub: v.optional(v.string()) }),
  component: Parametrizacion,
});

/** Nombre del permiso que hace falta para editar, tal como se ve en Seguridad → Permisos. */
const PERMISO_EDITAR = {
  rutas: "param.rutas.editar (Editar rutas)",
  tarifas: "param.tarifas.editar (Editar tarifas)",
  operacion: "param.operacion.editar (Editar paradas, vehículos y choferes)",
} as const;

/**
 * Parametrización del MVP. Rutas y tarifas: localidades → rutas que las unen → tarifas por ruta.
 * Carga y flota: clases de carga → transportistas → sus vehículos → sus choferes. Clientes: los
 * documentos del registro. Control: la auditoría de todo lo anterior. Las paradas de alimentación,
 * descanso y combustible llegan con la hoja de ruta.
 */
function Parametrizacion() {
  const { pestana } = Route.useSearch();
  const navigate = useNavigate({ from: "/parametrizacion" });
  const { sesion, cargando, puede } = useSesion();

  if (cargando || !sesion) return <Cargando />;

  const rutas = "Rutas y tarifas";
  const flota = "Carga y flota";
  const verRutas = puede("param.rutas.ver");
  const verTarifas = puede("param.tarifas.ver");
  const verOperacion = puede("param.operacion.ver");
  const secciones: (Seccion<Pestana> & { ver: boolean })[] = [
    { id: "localidades", etiqueta: "Localidades", icono: MapPinIcon, grupo: rutas, ver: verRutas },
    { id: "rutas", etiqueta: "Rutas", icono: RouteIcon, grupo: rutas, ver: verRutas },
    { id: "tarifas", etiqueta: "Tarifas e IVA", icono: CoinsIcon, grupo: rutas, ver: verTarifas },
    { id: "condiciones", etiqueta: "Condiciones comerciales", icono: WalletIcon, grupo: rutas, ver: verTarifas },
    { id: "clases", etiqueta: "Clases de carga", icono: PackageIcon, grupo: flota, ver: verOperacion },
    { id: "transportistas", etiqueta: "Transportistas", icono: Building2Icon, grupo: flota, ver: verOperacion },
    { id: "vehiculos", etiqueta: "Vehículos", icono: TruckIcon, grupo: flota, ver: verOperacion },
    { id: "choferes", etiqueta: "Choferes", icono: UsersIcon, grupo: flota, ver: verOperacion },
    {
      id: "documentos-cliente",
      etiqueta: "Documentos de cliente",
      icono: FileTextIcon,
      grupo: "Clientes",
      ver: verOperacion,
    },
    {
      id: "auditoria",
      etiqueta: "Auditoría",
      icono: HistoryIcon,
      grupo: "Control",
      ver: verRutas || verTarifas || verOperacion,
    },
  ];
  const permitidas = secciones.filter((s) => s.ver);
  if (!permitidas.length) return <Aviso tono="info">Su rol no tiene acceso a la parametrización.</Aviso>;
  const activa = permitidas.find((s) => s.id === pestana)?.id ?? (permitidas[0] as Seccion<Pestana>).id;
  const editaRutas = puede("param.rutas.editar");
  const editaTarifas = puede("param.tarifas.editar");
  const editaOperacion = puede("param.operacion.editar");

  /** Contenido de la sección; si el rol solo consulta, se dice qué permiso falta para editar. */
  const seccion = (id: Pestana, editable: boolean, permiso: string, contenido: React.ReactNode) => (
    <TabsContent value={id} className="flex flex-col gap-4">
      {!editable && (
        <Aviso tono="info" titulo="Solo consulta">
          Su rol ({sesion.rol.nombre}) puede ver esta sección. Para crear, editar o desactivar hace falta el permiso{" "}
          {permiso}
          {puede("seguridad.roles") ? "; se agrega al rol en Seguridad → Roles." : "."}
        </Aviso>
      )}
      {contenido}
    </TabsContent>
  );

  return (
    <>
      <EncabezadoPagina
        antetitulo="Configuración de operaciones"
        titulo="Parametrización"
        acciones={
          puede("seguridad.usuarios", "seguridad.roles") && (
            <Link to="/accesos" className="text-sm font-medium text-[#1F5F8B] hover:underline">
              Seguridad: usuarios, roles y permisos →
            </Link>
          )
        }
      >
        Localidades, rutas autorizadas, tarifas y características del transportista. Con esto se cotiza y se verifica si
        se puede atender una carga. Los cambios aplican a solicitudes nuevas y quedan en la auditoría.
      </EncabezadoPagina>

      <MenuSecciones
        etiqueta="Parámetros"
        secciones={permitidas}
        activa={activa}
        onCambio={(id) => navigate({ search: { pestana: id }, replace: true })}
      >
        {seccion("localidades", editaRutas, PERMISO_EDITAR.rutas, <PestanaLocalidades editable={editaRutas} />)}
        {seccion("rutas", editaRutas, PERMISO_EDITAR.rutas, <PestanaRutas editable={editaRutas} />)}
        {seccion("tarifas", editaTarifas, PERMISO_EDITAR.tarifas, <PestanaTarifas editable={editaTarifas} />)}
        {seccion("condiciones", editaTarifas, PERMISO_EDITAR.tarifas, <PestanaCondiciones editable={editaTarifas} />)}
        {seccion("clases", editaOperacion, PERMISO_EDITAR.operacion, <PestanaClasesCarga editable={editaOperacion} />)}
        {seccion(
          "transportistas",
          editaOperacion,
          PERMISO_EDITAR.operacion,
          <PestanaTransportistas editable={editaOperacion} />,
        )}
        {seccion("vehiculos", editaOperacion, PERMISO_EDITAR.operacion, <PestanaVehiculos editable={editaOperacion} />)}
        {seccion("choferes", editaOperacion, PERMISO_EDITAR.operacion, <PestanaChoferes editable={editaOperacion} />)}
        {seccion(
          "documentos-cliente",
          editaOperacion,
          PERMISO_EDITAR.operacion,
          <TablaTiposDocumento aplicaA="CLIENTE" editable={editaOperacion} />,
        )}
        <TabsContent value="auditoria">
          <TablaAuditoria
            ruta="/parametros/auditoria"
            titulo="Auditoría de la parametrización"
            descripcion="Cada alta, cambio o desactivación con quién la hizo, cuándo y el registro antes y después. Los cambios de usuarios, roles y permisos están en Seguridad → Auditoría."
            entidades={[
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
        </TabsContent>
      </MenuSecciones>
    </>
  );
}
