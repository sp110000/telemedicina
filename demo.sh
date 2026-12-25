#!/bin/sh
# Levanta toda la plataforma con datos sintéticos:  ./demo.sh    La apaga y borra sus datos:  ./demo.sh borrar
set -eu
cd "$(dirname "$0")"
c() { docker compose --env-file .env.demo -p telemedicina-demo "$@"; }
if [ "${1:-}" = borrar ]; then c down -v; rm -f .env.demo; exit; fi
if [ "${1:-}" = correos ]; then c exec app sh -c 'cat .correos/buzon.jsonl 2>/dev/null || echo "Sin correos"'; exit; fi
if [ ! -f .env.demo ]; then
  k() { openssl rand -hex "$1"; }
  umask 077
  cat > .env.demo <<F
SITIO=:80
PUERTO_HTTP=8080
PUERTO_HTTPS=8443
BETTER_AUTH_URL=http://localhost:8080
BETTER_AUTH_SECRET=$(k 32)
LLAVE_DATOS=$(openssl rand -base64 32)
TURN_SECRETO=$(k 24)
POSTGRES_PASSWORD=$(k 24)
CLAVE_RESPALDO=$(k 24)
CLAVE_DEMO=$(k 8)
ATENCION_REAL=false
IP_PUBLICA=127.0.0.1
TURN_URLS=turn:127.0.0.1:3478?transport=udp,turn:127.0.0.1:3478?transport=tcp
CORREO_BUZON_LOCAL=1
WOMPI_ACTIVO=1
F
fi
c up -d --build --wait
c exec app npm run -s sembrar-demo
echo "Abre http://localhost:8080 · Correos de prueba: ./demo.sh correos · Contraseña de demostración: grep CLAVE_DEMO .env.demo"
