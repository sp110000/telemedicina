# Vender consultas por Google Meet

Página de https://telemedicina.historiasclinicas.net: solución temporal sin servidor. Se publica con GitHub Pages desde este repositorio y la cita se acuerda por WhatsApp.

## Publicarla (una sola vez)
1. **Settings → General → Default branch**: `main`. Sin esto GitHub puede negar la publicación.
2. **Settings → Pages → Source**: «GitHub Actions».
3. Fusiona a `main` el PR de esta página.
4. **Settings → Pages → Custom domain**: `telemedicina.historiasclinicas.net`.
5. Donde está el DNS del dominio (Namecheap), crea un registro `CNAME`: nombre `telemedicina`, valor `sp110000.github.io`. No toques los demás.
6. Cuando GitHub lo permita, marca **Enforce HTTPS**.
7. Para que el botón de la app traiga aquí: en `historiasclinicas_net` crea la variable `TELEMEDICINA_URL` con `https://telemedicina.historiasclinicas.net` y vuelve a publicar ese sitio.

El día que haya servidor para la plataforma, usa la misma dirección: se cambia el DNS y los enlaces siguen sirviendo.

## Encenderla
En **este repositorio** → Settings → Secrets and variables → Actions → **Variables**:

| Variable | Para qué |
|---|---|
| `TELEMEDICINA_PROFESIONALES` | La lista: una línea por persona |
| `TELEMEDICINA_CONTACTO` | Opcional. WhatsApp al que te escriben los profesionales. Sin él, el mismo que publica la academia |
| `TELEMEDICINA_PLAN` | Opcional. Precio del token que muestra `/publicar/`. Sin él, `149999`. **Cámbialo cuando cambies el precio en la academia** |

```
Ana Ficticia | Médica general | 000001 | 573000000001 | 50000 | horario: lun-vie 8-12 14-18; sab 8-12 | hasta: 2027-01-31
Luis Ficticio | Psicólogo | 000002 | 573000000002 | 80000 | horario: lun-jue 17-20:30 | duracion: 45 | sobre: Terapia para adultos.
```

Los cinco primeros datos son obligatorios y van en ese orden: nombre, profesión, registro, WhatsApp (`57` y diez dígitos) y precio (`50000` o `50.000`). Los demás son opcionales, en cualquier orden:

| Dato | Ejemplo |
|---|---|
| `horario` | `lun-vie 8-12 14-18; sab 8-12`, en hora de Colombia de 0 a 24. **Sin él no salen la agenda ni «Disponible ahora»** |
| `duracion` | Minutos por consulta, de 10 a 120. Si falta, 30 |
| `sobre` | Una frase, hasta 200 letras |
| `foto` | Súbela a `pagina/sitio/fotos/` con el nombre de la persona (`ana-ficticia.jpg`) y sale sola; con otro nombre, escribe `foto: archivo.jpg`. Que sea de frente, cuadrada, de unos 1000 píxeles, y con su permiso. **Es lo primero que ve el paciente**; sin ella salen las iniciales |
| `hasta` | Último día pagado, `2027-01-31`. Después el perfil sale solo |

- **«Disponible ahora» (verde) y «No disponible» (rojo)** salen del horario de cada persona. No sabe si está ocupada: por eso ella confirma por WhatsApp. Si no va a atender, quítale el `horario`.
- Cada profesional tiene su propia dirección para compartir, según su nombre: `telemedicina.historiasclinicas.net/ana-ficticia/`.
- La agenda propone horas, no las reserva. Dos pacientes pueden pedir la misma.
- **Todo lo de la lista será público**, también en el registro de cada publicación, incluida la fecha `hasta`.
- Una línea con errores no se publica, y un dato opcional mal escrito se deja por fuera. «Publicar la página» avisa el número de línea.

Vuelve a ejecutar «Publicar la página» después de cada cambio. Para retirar a alguien, borra su línea. Cada madrugada se publica sola para retirar los planes vencidos. GitHub apaga esa tarea si el repositorio pasa 60 días sin cambios; se reactiva en Actions.

## Antes de agregar a un profesional
1. Comprueba su título y su registro (en el ReTHUS, si su profesión está ahí).
2. Pregunta quién presta el servicio: cada prestador necesita su propia habilitación en telemedicina.
3. Pídele por escrito permiso para publicar su nombre, registro, número y precio.
4. Acepta esta guía y la política: si la consulta no se pudo hacer, el paciente elige otra hora o recibe su dinero.
5. Cobra en su propia cuenta y lleva la historia clínica en su propio consultorio. No compartan pacientes, claves ni enlaces de Meet.

6. Es un directorio pagado, y la página lo dice. Cobra una tarifa fija por publicar, no por paciente, y pregúntale a tu abogado por las reglas de publicidad y ética médica.

## Cómo se vende el anuncio
El anuncio viene con la compra del token de historiasclinicas.net, que se paga con el Wompi de la academia. La página `/publicar/` lo explica. No se publica solo:

1. El profesional compra y te envía sus datos por WhatsApp.
2. **Busca el pago aprobado en tu panel de Wompi** con el correo que te dio. Un pantallazo no prueba nada.
3. Comprueba su registro, sube su foto y agrega su línea.
4. Ejecuta «Publicar la página».

Si le pones límite al anuncio, usa `hasta` y díselo antes de que compre. La página no ve las citas ni reparte dinero.

## Cada cita
1. **Acuerda la hora** por WhatsApp y envía los datos de la cuenta.
2. **Verifica el pago en tu banco.** Un pantallazo no prueba nada.
3. **Crea el enlace** en Google Calendar: evento nuevo → «Agregar videollamada de Google Meet». Uno distinto por paciente; repetirlo permite que uno entre en la consulta de otro. En el título, solo «Consulta»: sin nombre ni motivo.
4. **En la llamada**, admite solo a tu paciente. Pídele ver su documento, pregunta dónde está y a quién llamar en una emergencia, y pide el consentimiento.
5. **No grabes** ni uses transcripción o notas automáticas.
6. **Haz la historia en el consultorio**, con la modalidad y el consentimiento anotados, y entrega el PDF por el medio que el paciente acepte.

## Mensajes para copiar
**Pago:** Hola. Tengo libre el [día] a las [hora], hora de Colombia. La consulta cuesta [precio]. Puedes transferir a [cuenta]. Cuando vea el pago en el banco te confirmo. Por favor no envíes síntomas ni exámenes por aquí. Si es una urgencia, llama al 123.

**Confirmación:** Tu cita quedó confirmada: [día], [hora]. Entra 5 minutos antes a este enlace, que es solo tuyo: [enlace]. Ten tu documento a la mano. Si falla, te llamo a este número.

**Consentimiento, leído al empezar:** Esta consulta es a distancia y no puedo examinarte con las manos; si hace falta, te pediré ir en persona. La videollamada pasa por Google Meet y yo no la grabo. Puedes detenerla cuando quieras. Si se corta, te llamo al celular. ¿Aceptas la atención? Y aparte, ¿autorizas que guarde tus datos en tu historia clínica?

Son borradores: que los revise un abogado.

## Lo que esto no resuelve
- **Habilitación.** Sigue haciendo falta declarar la modalidad de telemedicina, uses la plataforma que uses.
- **Google Meet.** La Resolución 1644 de 2026 (art. 24) pide plataformas licenciadas y con certificación de seguridad. No comprobamos que una cuenta gratuita de Gmail sirva para eso: pregúntalo.
- **WhatsApp.** El mismo artículo no lo acepta como plataforma de atención. Úsalo solo para acordar hora y pago.
