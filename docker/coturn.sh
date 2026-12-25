#!/bin/sh
# Arma la configuración de coturn a partir de las variables. Solo retransmite: no puede leer el audio ni el video.
set -eu
: "${TURN_SECRETO:?Falta TURN_SECRETO}" "${IP_PUBLICA:?Falta IP_PUBLICA}"
set -- -n --log-file=stdout --no-cli --no-tls --no-dtls --fingerprint --use-auth-secret --static-auth-secret="$TURN_SECRETO" \
  --realm=telemedicina --listening-port=3478 --min-port="${TURN_MIN:-49160}" --max-port="${TURN_MAX:-49259}" \
  --user-quota=12 --total-quota=60 --stale-nonce=600 --no-multicast-peers --no-tcp-relay
if [ "$IP_PUBLICA" = 127.0.0.1 ]; then
  # Solo pruebas en el mismo equipo.
  set -- "$@" --listening-ip=127.0.0.1 --relay-ip=127.0.0.1 --allow-loopback-peers
else
  if [ -n "${IP_PRIVADA:-}" ]; then set -- "$@" --external-ip="$IP_PUBLICA/$IP_PRIVADA" --allowed-peer-ip="$IP_PRIVADA"; else set -- "$@" --external-ip="$IP_PUBLICA"; fi
  # Que nadie use el TURN para llegar a la red interna.
  for r in 0.0.0.0-0.255.255.255 10.0.0.0-10.255.255.255 100.64.0.0-100.127.255.255 127.0.0.0-127.255.255.255 169.254.0.0-169.254.255.255 172.16.0.0-172.31.255.255 192.0.0.0-192.0.0.255 192.168.0.0-192.168.255.255 198.18.0.0-198.19.255.255 224.0.0.0-255.255.255.255 ::1 fc00::-fdff:ffff:ffff:ffff:ffff:ffff:ffff:ffff fe80::-febf:ffff:ffff:ffff:ffff:ffff:ffff:ffff; do set -- "$@" --denied-peer-ip="$r"; done
fi
exec turnserver "$@"
