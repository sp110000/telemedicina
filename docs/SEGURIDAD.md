# Seguridad

## La videollamada
- **Qué se cifra.** WebRTC cifra audio y video entre los dos navegadores (DTLS-SRTP). Las claves se acuerdan con huellas que pasan por nuestra señalización.
- **Qué implica.** Quien controle el servidor de la aplicación podría cambiar esas huellas y ponerse en medio. Por eso no prometemos más que eso: hay que cuidar el servidor.
- **Qué ve TURN.** Cuando no hay camino directo, coturn retransmite paquetes ya cifrados. Ve las direcciones IP, los horarios y el volumen; no el contenido. Sus registros están apagados.
- **Conexión directa.** Cada navegador conoce la dirección IP del otro. El consentimiento lo dice.
- **Chat.** Viaja por HTTPS y pasa por la memoria del servidor. No se guarda ni se registra.
- **No se graba.** El sistema no puede impedir que alguien grabe su propia pantalla.
- **Acceso.** El servidor revisa la sesión, la cita, el horario, el consentimiento y el origen de la página. Cerrar la sala expulsa a los dos. Una credencial TURN ya entregada sirve hasta 10 minutos más, pero sin sala no hay con quién hablar.

## Datos
| Dato | Protección |
|---|---|
| Motivo, notas, ubicación, contacto de emergencia, documento, celular, nombre de los documentos | AES-256-GCM en la base |
| Comprobantes, documentos y foto | AES-256-GCM en disco |
| Nombre, correo, nacimiento, fecha de la cita, consentimiento | Sin cifrar en la base: se usan para operar |
| Respaldos | AES-256-GCM con otra clave |

La llave (`LLAVE_DATOS`) está en el entorno del servidor, no en la base. Cifra también el disco del servidor. Las notas se borran 24 horas después de cerrar.

## Quién ve qué
- **Paciente:** sus citas, pagos y documentos.
- **Médico:** solo sus consultas.
- **Administrador:** nombre, correo, fecha, pago y comprobante. No el motivo, las notas ni los documentos. Ve que existe una cita médica, lo cual ya es un dato sensible: debe firmar confidencialidad.
- Si una persona tiene los dos papeles, ve ambas cosas.

Quien administra el servidor tiene la llave y podría leerlo todo.

## Controles
Dos pasos obligatorios para el personal; contraseñas de 12 o más caracteres; enlaces de un solo uso; límites de intentos; CSP con nonce y sin orígenes externos; archivos validados por su contenido; auditoría de vistas y descargas que la base no deja editar ni borrar; coturn sin acceso a redes internas.

## Límites conocidos
- El médico y el administrador que tengan acceso a la base como superusuario podrían quitar el disparador de la auditoría. Copia los respaldos fuera.
- No hay antivirus. Los PDF con código ejecutable visible se rechazan, pero uno comprimido puede pasar: ábrelos con un lector actualizado.
- La identidad se confirma en cámara con el documento, no contra la Registraduría.
- No ha tenido una prueba de penetración externa.
- `npm audit`: cuatro avisos moderados en `drizzle-kit`, que solo se usa al desarrollar.
