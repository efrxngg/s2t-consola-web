import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Building2Icon, CoinsIcon, MapPinIcon, RouteIcon, TruckIcon, UsersIcon } from "lucide-react";
import * as v from "valibot";
import { Aviso, Cargando, EncabezadoPagina } from "@/components/comunes";
import { MenuSecciones, type Seccion } from "@/components/MenuSecciones";
import { TabsContent } from "@/components/ui/tabs";
import { useSesion } from "@/hooks/sesion";
import { PestanaChoferes } from "./-parametrizacion/choferes";
import { PestanaLocalidades } from "./-parametrizacion/localidades";
import { PestanaRutas } from "./-parametrizacion/rutas";
import { PestanaTarifas } from "./-parametrizacion/tarifas";
import { PestanaTransportistas } from "./-parametrizacion/transportistas";
import { PestanaVehiculos } from "./-parametrizacion/vehiculos";

// En el orden en que se configuran: cada sección usa lo de las anteriores.
const PESTANAS = ["localidades", "rutas", "tarifas", "transportistas", "vehiculos", "choferes"] as const;
type Pestana = (typeof PESTANAS)[number];

export const Route = createFileRoute("/parametrizacion")({
  validateSearch: v.object({ pestana: v.optional(v.picklist(PESTANAS)) }),
  component: Parametrizacion,
});

/**
 * Parametrización del MVP. Rutas y tarifas: localidades → rutas que las unen → tarifas por ruta.
 * Flota: transportistas → sus vehículos → sus choferes. Las paradas de alimentación, descanso y
 * combustible llegan con la hoja de ruta.
 */
function Parametrizacion() {
  const { pestana } = Route.useSearch();
  const navigate = useNavigate({ from: "/parametrizacion" });
  const { sesion, cargando, puede } = useSesion();

  if (cargando || !sesion) return <Cargando />;

  const rutas = "Rutas y tarifas";
  const flota = "Flota";
  const secciones: (Seccion<Pestana> & { ver: boolean })[] = [
    { id: "localidades", etiqueta: "Localidades", icono: MapPinIcon, grupo: rutas, ver: puede("param.rutas.ver") },
    { id: "rutas", etiqueta: "Rutas", icono: RouteIcon, grupo: rutas, ver: puede("param.rutas.ver") },
    { id: "tarifas", etiqueta: "Tarifas e IVA", icono: CoinsIcon, grupo: rutas, ver: puede("param.tarifas.ver") },
    {
      id: "transportistas",
      etiqueta: "Transportistas",
      icono: Building2Icon,
      grupo: flota,
      ver: puede("param.operacion.ver"),
    },
    { id: "vehiculos", etiqueta: "Vehículos", icono: TruckIcon, grupo: flota, ver: puede("param.operacion.ver") },
    { id: "choferes", etiqueta: "Choferes", icono: UsersIcon, grupo: flota, ver: puede("param.operacion.ver") },
  ];
  const permitidas = secciones.filter((s) => s.ver);
  if (!permitidas.length) return <Aviso tono="info">Su rol no tiene acceso a la parametrización.</Aviso>;
  const activa = permitidas.find((s) => s.id === pestana)?.id ?? (permitidas[0] as Seccion<Pestana>).id;
  const editaOperacion = puede("param.operacion.editar");

  return (
    <>
      <EncabezadoPagina
        antetitulo="Configuración de operaciones"
        titulo="Parametrización"
        acciones={
          puede("seguridad.usuarios", "seguridad.roles") && (
            <Link to="/accesos" className="text-sm font-medium text-[#1F5F8B] hover:underline">
              Usuarios, roles y permisos →
            </Link>
          )
        }
      >
        Localidades, rutas autorizadas, tarifas y características del transportista. Con esto se cotiza y se verifica si
        se puede atender una carga. Los cambios aplican a solicitudes nuevas.
      </EncabezadoPagina>

      <MenuSecciones
        etiqueta="Parámetros"
        secciones={permitidas}
        activa={activa}
        onCambio={(id) => navigate({ search: { pestana: id }, replace: true })}
      >
        <TabsContent value="localidades">
          <PestanaLocalidades editable={puede("param.rutas.editar")} />
        </TabsContent>
        <TabsContent value="rutas">
          <PestanaRutas editable={puede("param.rutas.editar")} />
        </TabsContent>
        <TabsContent value="tarifas">
          <PestanaTarifas editable={puede("param.tarifas.editar")} />
        </TabsContent>
        <TabsContent value="transportistas">
          <PestanaTransportistas editable={editaOperacion} />
        </TabsContent>
        <TabsContent value="vehiculos">
          <PestanaVehiculos editable={editaOperacion} />
        </TabsContent>
        <TabsContent value="choferes">
          <PestanaChoferes editable={editaOperacion} />
        </TabsContent>
      </MenuSecciones>
    </>
  );
}
