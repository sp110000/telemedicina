# Instalación

## Qué necesitas
Un servidor Linux con Docker Compose, 2 GB de memoria, 20 GB de disco e **IP pública propia**. Instala una base limpia: no uses la de la demostración.

## DNS
Registro `A` de `telemedicina.historiasclinicas.net` a la IP del servidor. Si usas Cloudflare, en modo **solo DNS**: su proxy no deja pasar TURN.

## Puertos
| Puerto | Protocolo | Para |
|---|---|---|
| 80, 443 | TCP | Página y certificado automático |
| 3478 | UDP y TCP | TURN |
| 49160 a 49259 | UDP | Video retransmitido |

PostgreSQL y la aplicación no quedan expuestos.

## Pasos
```sh
git clone <repositorio> && cd telemedicina
cp .env.example .env && chmod 600 .env     # llena cada valor
docker compose up -d --build --wait
docker compose exec app npm run crear-usuario -- correo "Nombre" medico,admin
```
En `.env`: `SITIO=telemedicina.historiasclinicas.net`, `BETTER_AUTH_URL=https://telemedicina.historiasclinicas.net`, `IP_PUBLICA` con la IP y `TURN_URLS=turn:telemedicina.historiasclinicas.net:3478?transport=udp,turn:telemedicina.historiasclinicas.net:3478?transport=tcp`. Deja `ATENCION_REAL=false`. `IP_PRIVADA` solo si el servidor está detrás de un router o la nube le da una IP interna. El correo sale por SMTP; en Gmail, con una contraseña de aplicación.

`crear-usuario` envía el enlace para definir la contraseña. Luego activa los dos pasos y completa **Agenda**, **Perfil**, **Cuenta bancaria** y **Consentimiento**.

Guarda `LLAVE_DATOS` y `CLAVE_RESPALDO` fuera del servidor, en dos lugares. **Sin `LLAVE_DATOS` nadie puede leer los documentos**, ni con el respaldo.

Por último, en el repositorio `historiasclinicas_net` crea la variable `TELEMEDICINA_URL` con la dirección de la plataforma.

## Respaldo diario
```cron
30 3 * * * cd /ruta/telemedicina && docker compose exec -T app npm run -s respaldar
```
Queda cifrado en el volumen `respaldos` y conserva 14. **Cópialo a otro equipo**: en el mismo disco no protege de una avería.
```sh
docker compose cp app:/respaldos ./copia
```

## Restaurar
```sh
docker compose stop app
docker compose run --rm --no-deps app npm run -s restaurar -- /respaldos/ARCHIVO.tmr   # --reemplazar si ya hay datos
docker compose up -d --wait
```
Comprueba la integridad antes de tocar nada y al final descifra todos los pacientes y archivos. Ensáyalo cada tres meses.

## Actualizar
Respalda, luego `git pull && docker compose up -d --build --wait`. Las migraciones se aplican solas.

## Desarrollo sin Compose
Copia `.env.example` a `.env.local`, levanta PostgreSQL 17 y ejecuta `npm ci`, luego `node --env-file=.env.local --import tsx scripts/migrar.ts`, lo mismo con `iniciar.ts` y `sembrar-demo.ts`, y `npm run dev`.
