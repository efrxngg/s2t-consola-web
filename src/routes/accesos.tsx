import { createFileRoute, Link } from "@tanstack/react-router";
import { HistoryIcon, KeyRoundIcon, ShieldCheckIcon, UserCogIcon, UsersIcon } from "lucide-react";
import * as v from "valibot";
import { Aviso, Cargando, EncabezadoPagina } from "@/components/comunes";
import { MenuSecciones, type Seccion } from "@/components/MenuSecciones";
import { TabsContent } from "@/components/ui/tabs";
import { useSesion } from "@/hooks/sesion";
import { PestanaAsignacion } from "./-accesos/Asignacion";
import { PestanaAuditoria } from "./-accesos/Auditoria";
import { PestanaPermisos, PestanaRoles } from "./-accesos/Roles";
import { PestanaUsuarios } from "./-accesos/Usuarios";

// En el orden en que se configuran: permisos → roles que los agrupan → usuarios → su asignación.
const PESTANAS = ["permisos", "roles", "usuarios", "asignacion", "auditoria"] as const;
type Pestana = (typeof PESTANAS)[number];

export const Route = createFileRoute("/accesos")({
  validateSearch: v.object({ pestana: v.optional(v.picklist(PESTANAS)) }),
  component: Accesos,
});

function Accesos() {
  const { pestana } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { sesion, cargando, puede } = useSesion();

  if (cargando || !sesion) return <Cargando />;
  const usuarios = puede("seguridad.usuarios");
  const roles = puede("seguridad.roles");
  if (!usuarios && !roles) {
    return <Aviso tono="info">Su rol no tiene acceso a usuarios, roles y permisos.</Aviso>;
  }

  const permisosYRoles = "Permisos y roles";
  const personas = "Usuarios";
  const secciones: (Seccion<Pestana> & { ver: boolean })[] = [
    { id: "permisos", etiqueta: "Permisos", icono: KeyRoundIcon, grupo: permisosYRoles, ver: true },
    { id: "roles", etiqueta: "Roles", icono: ShieldCheckIcon, grupo: permisosYRoles, ver: true },
    { id: "usuarios", etiqueta: "Usuarios", icono: UsersIcon, grupo: personas, ver: true },
    { id: "asignacion", etiqueta: "Asignación de roles", icono: UserCogIcon, grupo: personas, ver: true },
    { id: "auditoria", etiqueta: "Auditoría", icono: HistoryIcon, grupo: "Control", ver: roles },
  ];
  const permitidas = secciones.filter((s) => s.ver);
  const activa = permitidas.find((s) => s.id === pestana)?.id ?? (permitidas[0] as Seccion<Pestana>).id;

  return (
    <>
      <nav aria-label="Ruta de navegación" className="mb-2 text-[13px] text-muted-foreground">
        <Link to="/parametrizacion" className="text-[#1F5F8B] hover:underline">
          Parametrización
        </Link>{" "}
        / Usuarios, roles y permisos
      </nav>
      <EncabezadoPagina titulo="Usuarios, roles y permisos">
        Los permisos se agrupan en roles y los roles se asignan a los usuarios. Lo que una persona puede hacer es la
        suma de los permisos de sus roles.
      </EncabezadoPagina>

      <MenuSecciones
        etiqueta="Seguridad"
        secciones={permitidas}
        activa={activa}
        onCambio={(id) => navigate({ search: { pestana: id }, replace: true })}
      >
        <TabsContent value="permisos">
          <PestanaPermisos puedeEditar={roles} />
        </TabsContent>
        <TabsContent value="roles">
          <PestanaRoles puedeEditar={roles} />
        </TabsContent>
        <TabsContent value="usuarios">
          <PestanaUsuarios puedeEditar={usuarios} />
        </TabsContent>
        <TabsContent value="asignacion">
          <PestanaAsignacion puedeEditar={usuarios} />
        </TabsContent>
        {roles && (
          <TabsContent value="auditoria">
            <PestanaAuditoria />
          </TabsContent>
        )}
      </MenuSecciones>
    </>
  );
}
