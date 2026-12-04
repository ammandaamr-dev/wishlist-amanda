#!/usr/bin/env bash
# Sobe um Postgres + PostgREST locais com stubs do Supabase (auth.uid, roles) para testes.
set -e
PGBIN=/usr/lib/postgresql/16/bin
DATA=${DATA:-/tmp/daily-pg}
PGRST=$(ls -d /nix/store/*postgrest-*-bin | head -1)/bin/postgrest
HERE=$(cd "$(dirname "$0")" && pwd)
rm -rf "$DATA"; mkdir -p "$DATA"; chown postgres "$DATA" 2>/dev/null || true
su postgres -c "$PGBIN/initdb -D $DATA -A trust -U postgres" >/dev/null
su postgres -c "$PGBIN/pg_ctl -D $DATA -o '-p 5433 -k /tmp' -l $DATA/log start" >/dev/null
sleep 2
psql -h /tmp -p 5433 -U postgres -q <<'SQL'
create role anon nologin; create role authenticated nologin; create role authenticator login noinherit;
grant anon, authenticated to authenticator;
create schema auth;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claims', true)::json->>'sub','')::uuid $$;
grant usage on schema auth to anon, authenticated; grant usage on schema public to anon, authenticated;
insert into auth.users values ('11111111-1111-1111-1111-111111111111','amanda@test.local'),('22222222-2222-2222-2222-222222222222','outra@test.local');
SQL
psql -h /tmp -p 5433 -U postgres -q -v ON_ERROR_STOP=1 -f "$HERE/../supabase/schema.sql"
psql -h /tmp -p 5433 -U postgres -q -v ON_ERROR_STOP=1 -f "$HERE/../supabase/schema.sql"  # idempotente
cat > /tmp/daily-pgrst.conf <<CONF
db-uri = "postgres://authenticator@/postgres?host=/tmp&port=5433"
db-schemas = "public"
db-anon-role = "anon"
jwt-secret = "super-secret-jwt-token-with-at-least-32-characters-long"
server-port = 3001
CONF
nohup $PGRST /tmp/daily-pgrst.conf > /tmp/daily-pgrst.log 2>&1 &
sleep 2; echo "db ok"
