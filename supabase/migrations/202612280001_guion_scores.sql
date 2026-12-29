create schema guion_private;
revoke all on schema guion_private from public,anon,authenticated;
create table guion_private.scores (
 category text not null check(category in ('Reel','TikTok','Short','YouTube','Anuncio','General')),
 arm integer not null check(arm between 0 and 2),
 good bigint not null default 0, total bigint not null default 0,
 primary key(category,arm)
);
create table guion_private.tickets (
 id uuid primary key default gen_random_uuid(),
 category text not null, arm integer not null,
 expires timestamptz not null default now()+interval '24 hours'
);
create index ticket_expiry on guion_private.tickets(expires);
alter table guion_private.scores enable row level security;
alter table guion_private.tickets enable row level security;
revoke all on all tables in schema guion_private from public,anon,authenticated;

create function guion_private.process_vote(category text,arm integer,positive boolean,ticket uuid,personal boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  selected integer;
  issued uuid;
  credential text := current_setting('request.headers',true)::jsonb->>'x-guion-token';
begin
 if encode(extensions.digest(credential,'sha256'),'hex') is distinct from '__TOKEN_DIGEST__' then
   raise insufficient_privilege;
 end if;
 if $1 is null or $1 not in ('Reel','TikTok','Short','YouTube','Anuncio','General') or $2 is null or $2 not between 0 and 2 then raise invalid_parameter_value; end if;
 delete from guion_private.tickets where expires<=now();
 if $3 is not null then
   delete from guion_private.tickets t where t.id=$4 and t.category=$1 and t.arm=$2;
   if not found then return jsonb_build_object('shared',false); end if;
   insert into guion_private.scores as v values ($1,$2,$3::int,1)
   on conflict on constraint scores_pkey do update set good=v.good+excluded.good,total=v.total+1;
   return jsonb_build_object('shared',true);
 end if;
 if not $5 and random()<0.8 then
   select v.arm into selected from guion_private.scores v where v.category=$1 and v.total>=5 and v.good*2>v.total
   order by (v.good+2.0)/(v.total+4) desc,v.total desc,v.arm limit 1;
 end if;
 selected:=coalesce(selected,$2);
 insert into guion_private.tickets(category,arm) values ($1,selected) returning id into issued;
 return jsonb_build_object('winner',selected,'ticket',issued);
end $$;
revoke all on function guion_private.process_vote(text,integer,boolean,uuid,boolean) from public,anon,authenticated;
grant usage on schema guion_private to anon;
grant execute on function guion_private.process_vote(text,integer,boolean,uuid,boolean) to anon;
create function public.guion_scores(category text,arm integer,positive boolean,ticket uuid,personal boolean)
returns jsonb language sql security invoker set search_path='' as $$
 select guion_private.process_vote($1,$2,$3,$4,$5);
$$;
revoke all on function public.guion_scores(text,integer,boolean,uuid,boolean) from public,authenticated;
grant execute on function public.guion_scores(text,integer,boolean,uuid,boolean) to anon;
notify pgrst, 'reload schema';
