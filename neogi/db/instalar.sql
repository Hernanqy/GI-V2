-- neoGI 1 · Ejecutar una sola vez en GI Cultura V2. No reemplaza tablas de GI.
begin;
do $$ begin
 perform id,display_name,active from public.profiles limit 0;
 perform id,title,status from public.entries limit 0;
 perform id,name from public.spaces limit 0;
end $$;
create schema neogi;
revoke all on schema neogi from public,anon,authenticated;
create table neogi.chats(id uuid primary key default gen_random_uuid(),title text not null,members uuid[] not null,created timestamptz default now());
create table neogi.posts(id bigint generated always as identity primary key,chat uuid not null references neogi.chats,author uuid not null,body text not null check(length(trim(body)) between 1 and 3000),sent timestamptz default now(),task jsonb,nonce uuid not null,unique(author,nonce));
create index on neogi.posts(chat,id desc);
create table neogi.reads(person uuid,chat uuid,last_id bigint not null,primary key(person,chat));
create table neogi.devices(person uuid,device uuid primary key,delivery text not null,updated timestamptz default now());
alter table neogi.chats enable row level security;
alter table neogi.posts enable row level security;
alter table neogi.reads enable row level security;
alter table neogi.devices enable row level security;
create function neogi.unread(u uuid,c uuid default null) returns bigint language sql stable set search_path='' as $$
select count(*) from neogi.posts p join neogi.chats r on p.chat=r.id
left join neogi.reads d on d.chat=r.id and d.person=u
where u=any(r.members) and (c is null or r.id=c) and p.author<>u and p.id>coalesce(d.last_id,0)
$$;
create function public.neogi_v1(op text, args jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); c uuid:=(args->>'chat')::uuid; r neogi.chats; p neogi.posts;
 ids uuid[]; k int; t jsonb; ass uuid; label text; event text; s text; nid bigint;
begin
 if not exists(select 1 from public.profiles where id=u and active) then raise exception 'Perfil de GI inactivo' using errcode='42501'; end if;
 if op='sync' then
 return jsonb_build_object('me',u,'users',(select jsonb_agg(jsonb_build_object('id',id,'name',display_name)) from public.profiles where active),
 'rooms',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'members',a.members,'name',a.title,'unread',neogi.unread(u,a.id),'last',(select max(id) from neogi.posts where chat=a.id)) order by coalesce((select max(id) from neogi.posts where chat=a.id),0) desc,a.created desc) from neogi.chats a where u=any(a.members)),'[]'));
 elsif op='group' then
 select array_agg(distinct x order by x) into ids from (select value::uuid x from jsonb_array_elements_text(args->'members') union select u) q;
 if cardinality(ids) not between 2 and 100 or (select count(*) from public.profiles where active and id=any(ids))<>cardinality(ids) then raise exception 'Integrantes inválidos';end if;
 label:=trim(coalesce(args->>'title',''));
 if length(label)>60 or (label='' and cardinality(ids)<>2) then raise exception 'Nombre inválido';end if;
 if label='' then
 perform pg_advisory_xact_lock(hashtext(ids::text));
 select id into c from neogi.chats where members=ids and title='' limit 1;
 if found then return to_jsonb(c);end if;
 end if;
 insert into neogi.chats(title,members) values(label,ids) returning id into c;
 return to_jsonb(c);
 elsif op='device' then
 if length(args->>'delivery')>4096 or (select count(*) from neogi.devices where person=u)>12 then raise exception 'Dispositivo inválido';end if;
 insert into neogi.devices values(u,(args->>'device')::uuid,args->>'delivery',now())
 on conflict(device) do update set delivery=excluded.delivery,updated=now() where neogi.devices.person=u;
 return 'true';
 elsif op='off' then
 delete from neogi.devices where person=u and device=(args->>'device')::uuid;return 'true';
 end if;
 select * into r from neogi.chats where id=c and u=any(members);
 if not found then raise exception 'Chat privado' using errcode='42501';end if;
 if op='history' then
 return coalesce((select jsonb_agg(q order by q.id) from (select id,author,body,sent,task from neogi.posts where chat=c and id<coalesce((args->>'before')::bigint,9223372036854775807) order by id desc limit 80) q),'[]');
 elsif op='pending' then
 return coalesce((select jsonb_agg(q order by q.id) from (select id,author,body,sent,task from neogi.posts where chat=c and (task->>'step')::int<4) q),'[]');
 elsif op='seen' then
 select max(id) into nid from neogi.posts where chat=c and id<=(args->>'last')::bigint;
 if nid is not null then insert into neogi.reads values(u,c,nid) on conflict(person,chat) do update set last_id=greatest(neogi.reads.last_id,excluded.last_id);end if;
 return to_jsonb(neogi.unread(u));
 end if;
 perform 1 from neogi.chats where id=c for update;
 if op='send' then
 if (select count(*) from neogi.posts where author=u and sent>now()-interval '1 minute')>=40 then raise exception 'Esperá un minuto';end if;
 insert into neogi.posts(chat,author,body,nonce) values(c,u,trim(args->>'text'),(args->>'nonce')::uuid) on conflict(author,nonce) do nothing returning id into nid;
 if nid is null then return '{"push":[]}';end if;
 elsif op in ('order','advance','issue','resolve') then
 select * into strict p from neogi.posts where id=(args->>'post')::bigint and chat=c for update;
 t:=p.task;
 if op='order' then
 ass:=(args->>'assignee')::uuid;
 if t is not null or ass is null or not ass=any(r.members) or not exists(select 1 from public.profiles where id=ass and active) then raise exception 'Pedido inválido';end if;
 t:=jsonb_build_object('step',0,'assignee',ass,'log','[]'::jsonb);
 event:='Pedido creado';
 else
 k:=(t->>'step')::int;
 if t is null or (t->>'assignee')::uuid<>u or k>=4 or k is distinct from (args->>'step')::int then raise exception 'Revisá el responsable y el estado';end if;
 if op='issue' and not (t?'issue') and length(trim(args->>'reason')) between 1 and 160 then
 event:='Demora · '||trim(args->>'reason');t:=t||jsonb_build_object('issue',event);
 elsif op='resolve' and t?'issue' then t:=t-'issue';event:='Inconveniente resuelto';
 elsif op='advance' and not(t?'issue') then
 event:=(array['Pedido tomado','Retiro confirmado','Entrega confirmada · falta devolución','Devolución confirmada'])[k+1];
 t:=t||jsonb_build_object('step',k+1);
 else raise exception 'Acción inválida';end if;
 end if;
 t:=jsonb_set(t,'{log}',(t->'log')||jsonb_build_array(jsonb_build_object('by',u,'at',now(),'event',event)));
 update neogi.posts set task=t where id=p.id;
 insert into neogi.posts(chat,author,body,nonce) values(c,u,'Pedido #'||p.id||' · '||event,gen_random_uuid()) returning id into nid;
 else raise exception 'Acción desconocida';end if;
 -- Los destinos están cifrados por el servidor. No incluyen contenido del chat.
 return jsonb_build_object('id',nid,'push',coalesce((select jsonb_agg(jsonb_build_object('to',d.person,'delivery',d.delivery,'n',neogi.unread(d.person))) from neogi.devices d join public.profiles a on a.id=d.person and a.active where d.person=any(r.members) and d.person<>u),'[]'));
end $$;
revoke all on function public.neogi_v1(text,jsonb) from public,anon;
grant execute on function public.neogi_v1(text,jsonb) to authenticated;
commit;
