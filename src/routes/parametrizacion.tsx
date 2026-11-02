import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import { Building2Icon, CoinsIcon, MapPinIcon, RouteIcon, TruckIcon, UsersIcon } from "lucide-react";
import { Tabs as TabsPrimitive } from "radix-ui";
import { useEffect, useRef } from "react";
import * as v from "valibot";
import { Aviso, Cargando, EncabezadoPagina } from "@/components/comunes";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { useSesion } from "@/hooks/sesion";
import { cn } from "@/lib/utils";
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
  const menu = useRef<HTMLDivElement>(null);
  // En el teléfono el menú es una fila que se desliza: se muestra la opción activa.
  useEffect(() => {
    menu.current?.querySelector("[data-state=active]")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [pestana, cargando]);

  if (cargando || !sesion) return <Cargando />;

  const visibles: { id: Pestana; etiqueta: string; icono: LucideIcon; grupo: string; ver: boolean }[] = [
    { id: "rutas", etiqueta: "Rutas", icono: RouteIcon, grupo: "Rutas y tarifas", ver: puede("param.rutas.ver") },
    {
      id: "localidades",
      etiqueta: "Localidades",
      icono: MapPinIcon,
      grupo: "Rutas y tarifas",
      ver: puede("param.rutas.ver"),
    },
    {
      id: "tarifas",
      etiqueta: "Tarifas e IVA",
      icono: CoinsIcon,
      grupo: "Rutas y tarifas",
      ver: puede("param.tarifas.ver"),
    },
    { id: "vehiculos", etiqueta: "Vehículos", icono: TruckIcon, grupo: "Flota", ver: puede("param.operacion.ver") },
    { id: "choferes", etiqueta: "Choferes", icono: UsersIcon, grupo: "Flota", ver: puede("param.operacion.ver") },
    {
      id: "transportistas",
      etiqueta: "Transportistas",
      icono: Building2Icon,
      grupo: "Flota",
      ver: puede("param.operacion.ver"),
    },
  ];
  const permitidas = visibles.filter((p) => p.ver);
  const grupos = [...new Set(permitidas.map((p) => p.grupo))];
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

      {/* Menú lateral en pantallas anchas; en el teléfono pasa a una fila que se desliza. */}
      <Tabs
        value={activa}
        orientation="vertical"
        onValueChange={(valor) => navigate({ search: { pestana: valor as Pestana }, replace: true })}
        className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[220px_minmax(0,1fr)]"
      >
        <TabsPrimitive.List
          ref={menu}
          aria-label="Parámetros"
          className="-mx-6 flex scroll-px-6 gap-1 overflow-x-auto border-b px-6 pb-2 lg:sticky lg:top-6 lg:mx-0 lg:flex-col lg:overflow-visible lg:rounded-md lg:border lg:bg-card lg:p-2"
        >
          {grupos.map((grupo, i) => (
            <div key={grupo} className="contents lg:flex lg:flex-col lg:gap-0.5">
              <span
                aria-hidden
                className={cn(
                  "hidden px-3 pb-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase lg:block",
                  i > 0 ? "lg:mt-3" : "lg:mt-1",
                )}
              >
                {grupo}
              </span>
              {permitidas
                .filter((p) => p.grupo === grupo)
                .map(({ id, etiqueta, icono: Icono }) => (
                  <TabsPrimitive.Trigger
                    key={id}
                    value={id}
                    className="flex shrink-0 items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm font-medium whitespace-nowrap text-muted-foreground hover:bg-muted hover:text-foreground data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
                  >
                    <Icono className="size-4 shrink-0" aria-hidden />
                    {etiqueta}
                  </TabsPrimitive.Trigger>
                ))}
            </div>
          ))}
        </TabsPrimitive.List>
        <div className="min-w-0">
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
        </div>
      </Tabs>
    </>
  );
}
