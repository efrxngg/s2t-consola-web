import { createFileRoute, Link } from "@tanstack/react-router";
import * as v from "valibot";
import { Aviso, EncabezadoPagina } from "@/components/comunes";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSesion } from "@/hooks/sesion";
import { PestanaAsignacion } from "./-accesos/Asignacion";
import { PestanaAuditoria } from "./-accesos/Auditoria";
import { PestanaPermisos, PestanaRoles } from "./-accesos/Roles";
import { PestanaUsuarios } from "./-accesos/Usuarios";

const PESTANAS = ["usuarios", "roles", "permisos", "asignacion", "auditoria"] as const;
type Pestana = (typeof PESTANAS)[number];

export const Route = createFileRoute("/accesos")({
  validateSearch: v.object({ pestana: v.optional(v.picklist(PESTANAS)) }),
  component: Accesos,
});

function Accesos() {
  const { pestana } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { sesion, puede } = useSesion();
  const usuarios = puede("seguridad.usuarios");
  const roles = puede("seguridad.roles");

  if (sesion && !usuarios && !roles) {
    return <Aviso tono="info">Su rol no tiene acceso a usuarios, roles y permisos.</Aviso>;
  }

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

      <Tabs
        value={pestana ?? "usuarios"}
        onValueChange={(valor) => navigate({ search: { pestana: valor as Pestana }, replace: true })}
      >
        <TabsList aria-label="Seguridad">
          <TabsTrigger value="usuarios">Usuarios</TabsTrigger>
          <TabsTrigger value="roles">Roles</TabsTrigger>
          <TabsTrigger value="permisos">Permisos</TabsTrigger>
          <TabsTrigger value="asignacion">Asignación usuario · rol · permiso</TabsTrigger>
          {roles && <TabsTrigger value="auditoria">Auditoría</TabsTrigger>}
        </TabsList>
        <TabsContent value="usuarios">
          <PestanaUsuarios puedeEditar={usuarios} />
        </TabsContent>
        <TabsContent value="roles">
          <PestanaRoles puedeEditar={roles} />
        </TabsContent>
        <TabsContent value="permisos">
          <PestanaPermisos />
        </TabsContent>
        <TabsContent value="asignacion">
          <PestanaAsignacion puedeEditar={usuarios} />
        </TabsContent>
        {roles && (
          <TabsContent value="auditoria">
            <PestanaAuditoria />
          </TabsContent>
        )}
      </Tabs>
    </>
  );
}
