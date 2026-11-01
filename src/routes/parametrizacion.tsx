import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import * as v from "valibot";
import { Aviso, Cargando, EncabezadoPagina } from "@/components/comunes";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSesion } from "@/hooks/sesion";
import { PestanaChoferes } from "./-parametrizacion/choferes";
import { PestanaLocalidades } from "./-parametrizacion/localidades";
import { PestanaRutas } from "./-parametrizacion/rutas";
import { PestanaTarifas } from "./-parametrizacion/tarifas";
import { PestanaTransportistas } from "./-parametrizacion/transportistas";
import { PestanaVehiculos } from "./-parametrizacion/vehiculos";

const PESTANAS = ["rutas", "localidades", "tarifas", "vehiculos", "choferes", "transportistas"] as const;
type Pestana = (typeof PESTANAS)[number];

export const Route = createFileRoute("/parametrizacion")({
  validateSearch: v.object({ pestana: v.optional(v.picklist(PESTANAS)) }),
  component: Parametrizacion,
});

/**
 * Parametrización del MVP: rutas autorizadas y sus localidades, tarifas e IVA, vehículos, choferes y transportistas.
 * Las paradas (alimentación, descanso y combustible) llegan con la hoja de ruta.
 */
function Parametrizacion() {
  const { pestana } = Route.useSearch();
  const navigate = useNavigate({ from: "/parametrizacion" });
  const { sesion, cargando, puede } = useSesion();

  if (cargando || !sesion) return <Cargando />;

  const visibles: { id: Pestana; etiqueta: string; ver: boolean }[] = [
    { id: "rutas", etiqueta: "Rutas", ver: puede("param.rutas.ver") },
    { id: "localidades", etiqueta: "Localidades", ver: puede("param.rutas.ver") },
    { id: "tarifas", etiqueta: "Tarifas e IVA", ver: puede("param.tarifas.ver") },
    { id: "vehiculos", etiqueta: "Vehículos", ver: puede("param.operacion.ver") },
    { id: "choferes", etiqueta: "Choferes", ver: puede("param.operacion.ver") },
    { id: "transportistas", etiqueta: "Transportistas", ver: puede("param.operacion.ver") },
  ];
  const permitidas = visibles.filter((p) => p.ver);
  if (!permitidas.length) return <Aviso tono="info">Su rol no tiene acceso a la parametrización.</Aviso>;
  const activa = permitidas.some((p) => p.id === pestana) ? (pestana as Pestana) : (permitidas[0]?.id ?? "rutas");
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
        Rutas autorizadas, tarifas y características del transportista. Con esto se cotiza y se verifica si se puede
        atender una carga. Los cambios aplican a solicitudes nuevas.
      </EncabezadoPagina>

      <Tabs
        value={activa}
        onValueChange={(valor) => navigate({ search: { pestana: valor as Pestana }, replace: true })}
      >
        <TabsList aria-label="Parámetros">
          {permitidas.map((p) => (
            <TabsTrigger key={p.id} value={p.id}>
              {p.etiqueta}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="rutas">
          <PestanaRutas editable={puede("param.rutas.editar")} />
        </TabsContent>
        <TabsContent value="localidades">
          <PestanaLocalidades editable={puede("param.rutas.editar")} />
        </TabsContent>
        <TabsContent value="tarifas">
          <PestanaTarifas editable={puede("param.tarifas.editar")} />
        </TabsContent>
        <TabsContent value="vehiculos">
          <PestanaVehiculos editable={editaOperacion} />
        </TabsContent>
        <TabsContent value="choferes">
          <PestanaChoferes editable={editaOperacion} />
        </TabsContent>
        <TabsContent value="transportistas">
          <PestanaTransportistas editable={editaOperacion} />
        </TabsContent>
      </Tabs>
    </>
  );
}
