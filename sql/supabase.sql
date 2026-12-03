create extension if not exists pgcrypto;
create extension if not exists "uuid-ossp";

create table if not exists public.divisiones (
  id uuid primary key default gen_random_uuid(),
  nombre text not null unique,
  codigo text not null unique,
  responsable text,
  color text not null default '#061AB1',
  activo boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique,
  nombre text not null default '',
  apellidos text default '',
  telefono text,
  rol text not null default 'usuario' check (rol in ('super_admin','admin_division','usuario','lectura')),
  division_id uuid references public.divisiones(id) on delete set null,
  activo boolean not null default true,
  avatar_url text,
  ultimo_acceso timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.agencias (
  id uuid primary key default gen_random_uuid(),
  division_id uuid not null references public.divisiones(id) on delete restrict,
  nombre text not null,
  codigo text not null unique,
  ciudad text,
  provincia text,
  direccion text,
  telefono text,
  email text,
  responsable text,
  estado text not null default 'activa' check (estado in ('activa','inactiva','en_apertura','cerrada')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create sequence if not exists public.seq_gestion;

create table if not exists public.agencias (
  id uuid primary key default gen_random_uuid(),
  division_id uuid not null references public.divisiones(id) on delete restrict,
  nombre text not null,
  codigo text not null unique,
  ciudad text,
  provincia text,
  direccion text,
  telefono text,
  email text,
  responsable text,
  estado text not null default 'activa' check (estado in ('activa','inactiva','en_apertura','cerrada')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.gestiones (
  id uuid primary key default gen_random_uuid(),
  codigo text unique,


  titulo text not null,
  descripcion text,

  division_id uuid references public.divisiones(id) on delete set null,
  agencia_id uuid references public.agencias(id) on delete set null,

  responsable_id uuid references public.profiles(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,

  tipo text not null default 'operativa'
    check (tipo in (
      'operativa',
      'comercial',
      'calidad',
      'auditoria',
      'tecnologia',
      'facturacion',
      'formacion',
      'proyecto',
      'otros'
    )),

  prioridad text not null default 'media'
    check (prioridad in (
      'baja',
      'media',
      'alta',
      'critica'
    )),

  estado text not null default 'pendiente'
    check (estado in (
      'pendiente',
      'en_progreso',
      'esperando_respuesta',
      'bloqueada',
      'resuelta',
      'cancelada'
    )),

  fecha_objetivo date,
  fecha_resolucion timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.pendientes (
  id uuid primary key default gen_random_uuid(),
  gestion_id uuid references public.gestiones(id) on delete cascade,
  division_id uuid references public.divisiones(id) on delete set null,
  titulo text not null,
  descripcion text,
  estado text not null default 'pendiente' check (estado in ('pendiente','en_proceso','completado','bloqueado')),
  prioridad text not null default 'media' check (prioridad in ('baja','media','alta','critica')),
  fecha_limite date,
  asignado_a uuid references public.profiles(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.eventos (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  descripcion text,
  tipo text not null default 'visita' check (tipo in ('visita','auditoria','reunion','formacion','tarea')),
  inicio timestamptz not null default now(),
  fin timestamptz,
  todo_el_dia boolean not null default false,
  agencia_id uuid references public.agencias(id) on delete set null,
  division_id uuid references public.divisiones(id) on delete set null,
  color text default '#061AB1',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.documentos (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  descripcion text,
  categoria text default 'general',
  url text,
  division_id uuid references public.divisiones(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.notificaciones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  titulo text not null,
  mensaje text,
  url text,
  leida boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.actividad (
  id bigserial primary key,
  user_id uuid references public.profiles(id) on delete set null,
  accion text not null,
  entidad text,
  entidad_id uuid,
  detalle jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_agencias_division on public.agencias(division_id);
create index if not exists idx_gestiones_division on public.gestiones(division_id);
create index if not exists idx_gestiones_agencia on public.gestiones(agencia_id);
create index if not exists idx_gestiones_estado on public.gestiones(estado);
create index if not exists idx_gestiones_fecha_objetivo on public.gestiones(fecha_objetivo);
create index if not exists idx_pendientes_division on public.pendientes(division_id);
create index if not exists idx_pendientes_estado on public.pendientes(estado);
create index if not exists idx_eventos_inicio on public.eventos(inicio);
create index if not exists idx_notificaciones_user on public.notificaciones(user_id, leida);
create index if not exists idx_profiles_division on public.profiles(division_id);

create or replace function public.fn_rol() returns text language sql stable security definer set search_path=public as $$
  select coalesce((select rol from public.profiles where id = auth.uid()), 'lectura');
$$;

create or replace function public.fn_division() returns uuid language sql stable security definer set search_path=public as $$
  select division_id from public.profiles where id = auth.uid();
$$;

create or replace function public.fn_es_super() returns boolean language sql stable security definer set search_path=public as $$
  select public.fn_rol() = 'super_admin';
$$;

create or replace function public.fn_es_admin() returns boolean language sql stable security definer set search_path=public as $$
  select public.fn_rol() in ('super_admin','admin_division');
$$;

create or replace function public.fn_puede_escribir() returns boolean language sql stable security definer set search_path=public as $$
  select public.fn_rol() in ('super_admin','admin_division','usuario');
$$;

create or replace function public.fn_ver_division(d uuid) returns boolean language sql stable security definer set search_path=public as $$
  select public.fn_rol() = 'super_admin' or d is null or d = public.fn_division();
$$;

create or replace function public.fn_touch() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

create or replace function public.fn_gestion_codigo() returns trigger language plpgsql as $$
begin
  if new.codigo is null or new.codigo = '' then
    new.codigo := 'GES-' || to_char(now(),'YYYY') || '-' || lpad(nextval('public.seq_gestion')::text,4,'0');
  end if;
  return new;
end $$;

create or replace function public.fn_log_gestion() returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into public.actividad(user_id, accion, entidad, entidad_id, detalle)
  values (auth.uid(), lower(tg_op), 'gestiones', coalesce(new.id, old.id),
    jsonb_build_object('codigo', coalesce(new.codigo, old.codigo), 'estado', coalesce(new.estado, old.estado)));
  return coalesce(new, old);
end $$;

create or replace function public.fn_nuevo_usuario() returns trigger language plpgsql security definer set search_path=public as $$
declare vdiv uuid;
begin
  if (new.raw_user_meta_data->>'division_id') ~ '^[0-9a-fA-F-]{36}$' then
    vdiv := (new.raw_user_meta_data->>'division_id')::uuid;
  end if;
  insert into public.profiles (id, email, nombre, apellidos, rol, division_id)
  values (
    new.id,
    new.email,
    coalesce(nullif(new.raw_user_meta_data->>'nombre',''), split_part(new.email,'@',1)),
    coalesce(new.raw_user_meta_data->>'apellidos',''),
    case when new.raw_user_meta_data->>'rol' in ('super_admin','admin_division','usuario','lectura')
         then new.raw_user_meta_data->>'rol' else 'usuario' end,
    vdiv
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists trg_profiles_touch on public.profiles;
create trigger trg_profiles_touch before update on public.profiles for each row execute function public.fn_touch();
drop trigger if exists trg_agencias_touch on public.agencias;
create trigger trg_agencias_touch before update on public.agencias for each row execute function public.fn_touch();
drop trigger if exists trg_gestiones_touch on public.gestiones;
create trigger trg_gestiones_touch before update on public.gestiones for each row execute function public.fn_touch();
drop trigger if exists trg_gestiones_codigo on public.gestiones;
create trigger trg_gestiones_codigo before insert on public.gestiones for each row execute function public.fn_gestion_codigo();
drop trigger if exists trg_gestiones_log on public.gestiones;
create trigger trg_gestiones_log after insert or update or delete on public.gestiones for each row execute function public.fn_log_gestion();
drop trigger if exists trg_pendientes_touch on public.pendientes;
create trigger trg_pendientes_touch before update on public.pendientes for each row execute function public.fn_touch();
drop trigger if exists trg_nuevo_usuario on auth.users;
create trigger trg_nuevo_usuario after insert on auth.users for each row execute function public.fn_nuevo_usuario();

alter table public.divisiones enable row level security;
alter table public.profiles enable row level security;
alter table public.agencias enable row level security;
alter table public.gestiones enable row level security;
alter table public.pendientes enable row level security;
alter table public.eventos enable row level security;
alter table public.documentos enable row level security;
alter table public.notificaciones enable row level security;
alter table public.actividad enable row level security;


drop policy if exists div_select on public.divisiones;
create policy div_select on public.divisiones for select to authenticated using (true);
drop policy if exists div_write on public.divisiones;
create policy div_write on public.divisiones for all to authenticated using (public.fn_es_super()) with check (public.fn_es_super());

drop policy if exists prof_select on public.profiles;
create policy prof_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.fn_es_super() or (public.fn_rol() = 'admin_division' and division_id = public.fn_division()));
drop policy if exists prof_select_team on public.profiles;
create policy prof_select_team on public.profiles for select to authenticated
  using (division_id is not null and division_id = public.fn_division());
drop policy if exists prof_update_own on public.profiles;
create policy prof_update_own on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists prof_admin on public.profiles;
create policy prof_admin on public.profiles for all to authenticated
  using (public.fn_es_super() or (public.fn_rol() = 'admin_division' and division_id = public.fn_division()))
  with check (public.fn_es_super() or (public.fn_rol() = 'admin_division' and division_id = public.fn_division()));

drop policy if exists ag_select on public.agencias;
create policy ag_select on public.agencias for select to authenticated using (public.fn_ver_division(division_id));
drop policy if exists ag_insert on public.agencias;
create policy ag_insert on public.agencias for insert to authenticated
  with check (public.fn_puede_escribir() and (public.fn_es_super() or division_id = public.fn_division()));
drop policy if exists ag_update on public.agencias;
create policy ag_update on public.agencias for update to authenticated
  using (public.fn_es_admin() and (public.fn_es_super() or division_id = public.fn_division()))
  with check (public.fn_es_super() or division_id = public.fn_division());
drop policy if exists ag_delete on public.agencias;
create policy ag_delete on public.agencias for delete to authenticated
  using (public.fn_es_admin() and (public.fn_es_super() or division_id = public.fn_division()));

drop policy if exists ges_select on public.gestiones;
create policy ges_select on public.gestiones for select to authenticated using (public.fn_ver_division(division_id));
drop policy if exists ges_insert on public.gestiones;
create policy ges_insert on public.gestiones for insert to authenticated
  with check (public.fn_puede_escribir() and (public.fn_es_super() or division_id = public.fn_division()));
drop policy if exists ges_update on public.gestiones;
create policy ges_update on public.gestiones for update to authenticated
  using (public.fn_puede_escribir() and (public.fn_es_super() or division_id = public.fn_division()))
  with check (public.fn_es_super() or division_id = public.fn_division());
drop policy if exists ges_delete on public.gestiones;
create policy ges_delete on public.gestiones for delete to authenticated
  using (public.fn_es_admin() and (public.fn_es_super() or division_id = public.fn_division()));

drop policy if exists pen_select on public.pendientes;
create policy pen_select on public.pendientes for select to authenticated using (public.fn_ver_division(division_id));
drop policy if exists pen_insert on public.pendientes;
create policy pen_insert on public.pendientes for insert to authenticated
  with check (public.fn_puede_escribir() and (public.fn_es_super() or division_id = public.fn_division()));
drop policy if exists pen_update on public.pendientes;
create policy pen_update on public.pendientes for update to authenticated
  using (public.fn_puede_escribir() and (public.fn_es_super() or division_id = public.fn_division()))
  with check (public.fn_es_super() or division_id = public.fn_division());
drop policy if exists pen_delete on public.pendientes;
create policy pen_delete on public.pendientes for delete to authenticated
  using (public.fn_puede_escribir() and (public.fn_es_super() or division_id = public.fn_division()));

drop policy if exists ev_select on public.eventos;
create policy ev_select on public.eventos for select to authenticated using (public.fn_ver_division(division_id));
drop policy if exists ev_insert on public.eventos;
create policy ev_insert on public.eventos for insert to authenticated
  with check (public.fn_puede_escribir() and (public.fn_es_super() or division_id = public.fn_division()));
drop policy if exists ev_update on public.eventos;
create policy ev_update on public.eventos for update to authenticated
  using (public.fn_puede_escribir() and (public.fn_es_super() or division_id = public.fn_division()))
  with check (public.fn_es_super() or division_id = public.fn_division());
drop policy if exists ev_delete on public.eventos;
create policy ev_delete on public.eventos for delete to authenticated
  using (public.fn_puede_escribir() and (public.fn_es_super() or division_id = public.fn_division()));

drop policy if exists doc_select on public.documentos;
create policy doc_select on public.documentos for select to authenticated using (public.fn_ver_division(division_id));
drop policy if exists doc_write on public.documentos;
create policy doc_write on public.documentos for all to authenticated
  using (public.fn_es_admin()) with check (public.fn_es_admin());

drop policy if exists not_select on public.notificaciones;
create policy not_select on public.notificaciones for select to authenticated using (user_id = auth.uid());
drop policy if exists not_update on public.notificaciones;
create policy not_update on public.notificaciones for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists not_insert on public.notificaciones;
create policy not_insert on public.notificaciones for insert to authenticated with check (public.fn_es_admin() or user_id = auth.uid());

drop policy if exists act_select on public.actividad;
create policy act_select on public.actividad for select to authenticated using (public.fn_es_admin());

grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

create or replace view public.v_gestiones with (security_invoker = true) as
select g.*, a.nombre as agencia_nombre, d.nombre as division_nombre,
       coalesce(p.nombre || ' ' || coalesce(p.apellidos,''), '') as responsable_nombre
from public.gestiones g
left join public.agencias a on a.id = g.agencia_id
left join public.divisiones d on d.id = g.division_id
left join public.profiles p on p.id = g.responsable_id;

create or replace view public.v_agencias with (security_invoker = true) as
select a.*, d.nombre as division_nombre, d.codigo as division_codigo,
       (select count(*) from public.gestiones g where g.agencia_id = a.id) as total_gestiones
from public.agencias a left join public.divisiones d on d.id = a.division_id;

create or replace function public.fn_dashboard()
returns json language plpgsql stable security definer set search_path=public as $$
declare r json;
begin
  select json_build_object(
    'agencias',(select count(*) from public.agencias where public.fn_ver_division(division_id)),
    'gestiones',(select count(*) from public.gestiones where public.fn_ver_division(division_id)),
    'abiertas',(select count(*) from public.gestiones where estado in ('abierta','en_proceso','pendiente') and public.fn_ver_division(division_id)),
    'cerradas',(select count(*) from public.gestiones where estado in ('resuelta','cerrada') and public.fn_ver_division(division_id)),
    'pendientes',(select count(*) from public.pendientes where estado <> 'completado' and public.fn_ver_division(division_id)),
    'vencidas',(select count(*) from public.gestiones where fecha_objetivo < current_date and estado not in ('resuelta','cerrada') and public.fn_ver_division(division_id)),
    'por_estado',(select coalesce(json_agg(row_to_json(t)),'[]'::json) from (select estado, count(*) total from public.gestiones where public.fn_ver_division(division_id) group by estado) t),
    'por_division',(select coalesce(json_agg(row_to_json(t)),'[]'::json) from (select d.nombre, count(g.id) total from public.divisiones d left join public.gestiones g on g.division_id = d.id group by d.nombre order by d.nombre) t),
    'por_tipo',(select coalesce(json_agg(row_to_json(t)),'[]'::json) from (select tipo, count(*) total from public.gestiones where public.fn_ver_division(division_id) group by tipo) t),
    'ultimas',(select coalesce(json_agg(row_to_json(t)),'[]'::json) from (select g.id, g.codigo, g.titulo, g.estado, g.prioridad, g.created_at, a.nombre as agencia from public.gestiones g left join public.agencias a on a.id = g.agencia_id where public.fn_ver_division(g.division_id) order by g.created_at desc limit 8) t)
  ) into r;
  return r;
end $$;

insert into public.divisiones (nombre, codigo, color, responsable) values
 ('Centro-Norte','CN','#061AB1','Dirección Centro-Norte'),
 ('Noroeste','NO','#0A2EE0','Dirección Noroeste'),
 ('Noreste','NE','#1B3BEB','Dirección Noreste'),
 ('Este','ES','#FFC000','Dirección Este'),
 ('Sur','SU','#FFD100','Dirección Sur')
on conflict (codigo) do nothing;

insert into public.agencias (division_id, nombre, codigo, ciudad, provincia, direccion, telefono, email, responsable, estado)
select d.id, v.nombre, v.codigo, v.ciudad, v.provincia, v.direccion, v.telefono, v.email, v.responsable, v.estado
from (values
 ('CN','Agencia Madrid Centro','AG-MAD-001','Madrid','Madrid','C/ Gran Vía 45','910000101','madrid.centro@escuelamanagement.es','Laura Gómez','activa'),
 ('CN','Agencia Valladolid','AG-VLL-002','Valladolid','Valladolid','Pº Zorrilla 12','983000102','valladolid@escuelamanagement.es','Javier Ruiz','activa'),
 ('NO','Agencia A Coruña','AG-LCG-003','A Coruña','A Coruña','Rúa Real 8','981000103','acoruna@escuelamanagement.es','Marta Vila','activa'),
 ('NO','Agencia Oviedo','AG-OVD-004','Oviedo','Asturias','C/ Uría 22','985000104','oviedo@escuelamanagement.es','Diego Suárez','en_apertura'),
 ('NE','Agencia Zaragoza','AG-ZAZ-005','Zaragoza','Zaragoza','Paseo Independencia 30','976000105','zaragoza@escuelamanagement.es','Elena Pardo','activa'),
 ('NE','Agencia Bilbao','AG-BIO-006','Bilbao','Bizkaia','Gran Vía 40','944000106','bilbao@escuelamanagement.es','Iker Etxeberria','activa'),
 ('ES','Agencia Valencia','AG-VLC-007','Valencia','Valencia','C/ Colón 15','963000107','valencia@escuelamanagement.es','Nuria Sanz','activa'),
 ('ES','Agencia Alicante','AG-ALC-008','Alicante','Alicante','Av. Maisonnave 9','965000108','alicante@escuelamanagement.es','Pablo Miralles','inactiva'),
 ('SU','Agencia Sevilla','AG-SVQ-009','Sevilla','Sevilla','Av. Constitución 18','954000109','sevilla@escuelamanagement.es','Carmen Núñez','activa'),
 ('SU','Agencia Málaga','AG-AGP-010','Málaga','Málaga','C/ Larios 21','952000110','malaga@escuelamanagement.es','Álvaro Bautista','activa')
) as v(div, nombre, codigo, ciudad, provincia, direccion, telefono, email, responsable, estado)
join public.divisiones d on d.codigo = v.div
on conflict (codigo) do nothing;

insert into public.gestiones (
  division_id,
  agencia_id,
  tipo,
  titulo,
  descripcion,
  estado,
  prioridad,
  fecha_objetivo
)
select
  a.division_id,
  a.id,
  v.tipo,
  v.titulo,
  v.descripcion,
  v.estado,
  v.prioridad,
  current_date + v.limite
from (
values
 ('AG-MAD-001','operativa','Incidencia en sistema de matrículas','Error al registrar altas del turno de tarde','en_progreso','alta',2,3),
 ('AG-MAD-001','auditoria','Auditoría trimestral de calidad','Revisión de expedientes y documentación obligatoria','pendiente','media',5,10),
 ('AG-VLL-002','comercial','Visita de seguimiento comercial','Reunión con dirección de la agencia','pendiente','media',1,7),
 ('AG-LCG-003','operativa','Actualizar cartelería corporativa','Sustitución de vinilos y señalización interior','pendiente','baja',8,14),
 ('AG-OVD-004','proyecto','Apertura nueva agencia Oviedo','Planificación de obra, mobiliario y sistema','en_progreso','critica',20,45),
 ('AG-ZAZ-005','operativa','Optimización de flujo de caja','Implantación de nuevo procedimiento de cierre','en_progreso','alta',6,21),
 ('AG-BIO-006','operativa','Fallo de conectividad en TPV','Se producen cortes intermitentes en hora punta','resuelta','alta',12,2),
 ('AG-VLC-007','auditoria','Control de inventario y material','Recuento y conciliación con sistema central','resuelta','media',25,1),
 ('AG-SVQ-009','comercial','Visita institucional','Encuentro con partner local y presentación de resultados','pendiente','media',0,5),
 ('AG-AGP-010','operativa','Formación de nuevo personal','Formación en atención al cliente y procedimientos','pendiente','alta',3,9)
) as v(
  ag,
  tipo,
  titulo,
  descripcion,
  estado,
  prioridad,
  dias,
  limite
)
join public.agencias a on a.codigo = v.ag
on conflict do nothing;

insert into public.pendientes (gestion_id, division_id, titulo, descripcion, estado, prioridad, fecha_limite)
select g.id, g.division_id, v.titulo, null, v.estado, v.prioridad, current_date + v.limite
from (values
 ('Incidencia en sistema de matrículas','Validar parche con proveedor','en_proceso','alta',2),
 ('Incidencia en sistema de matrículas','Comunicar solución a agencia','pendiente','media',4),
 ('Auditoría trimestral de calidad','Solicitar expedientes faltantes','pendiente','alta',6),
 ('Apertura nueva agencia Oviedo','Firma de contrato de alquiler','completado','critica',-1),
 ('Apertura nueva agencia Oviedo','Instalación de red y telefonía','pendiente','alta',12),
 ('Optimización de flujo de caja','Piloto en 3 agencias','en_proceso','media',8),
 ('Visita institucional','Preparar presentación de resultados','pendiente','media',3)
) as v(gestion, titulo, estado, prioridad, limite)
join public.gestiones g on g.titulo = v.gestion
on conflict do nothing;

insert into public.eventos (titulo, descripcion, tipo, inicio, fin, todo_el_dia, agencia_id, division_id, color)
select v.titulo, v.descripcion, v.tipo, now() + (v.dias || ' days')::interval,
       now() + (v.dias || ' days')::interval + interval '2 hours', false, null, d.id, v.color
from (values
 ('Comité operativo semanal','Revisión de KPIs de división','reunion',1,'#061AB1','CN'),
 ('Visita Agencia Zaragoza','Auditoría de proceso de ventas','visita',2,'#FFC000','NE'),
 ('Formación Supabase & BI','Sesión interna para responsables','formacion',4,'#FFD100','ES'),
 ('Auditoría Agencia Sevilla','Control documental','auditoria',6,'#061AB1','SU')
) as v(titulo, descripcion, tipo, dias, color, div)
join public.divisiones d on d.codigo = v.div
on conflict do nothing;

insert into public.documentos (titulo, descripcion, categoria, url) values
 ('Manual de procedimiento operativo','Procesos de gestión de agencias','procedimientos','#'),
 ('Plantilla de auditoría trimestral','Checklist oficial de auditoría','calidad','#'),
 ('Política de protección de datos','Normativa interna RGPD','legal','#')
on conflict do nothing;
