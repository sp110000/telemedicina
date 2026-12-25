# Estado

Actualizado el 25 de diciembre de 2026. Versión de demostración: el interruptor `ATENCION_REAL` está apagado.

## Hecho y probado
| Paso | Comprobación |
|---|---|
| Base, roles y dos pasos | Un comando levanta los cuatro servicios; sin dos pasos no hay panel |
| Perfil, agenda y reserva | Doce reservas a la vez: gana una. Máximo diario, descansos, vacaciones, menores |
| Pagos | Todos los estados, vencimiento, pago tardío, aviso duplicado, falso y con otro monto |
| Consentimiento y espera | Texto exacto, revocación que cancela, prueba previa |
| Videollamada | Dos Chromium con cámara simulada; video y audio medidos en ambos sentidos; también solo por TURN, tras cortar la red y tras reiniciar el servidor |
| Consulta y documentos | PDF idéntico al subido; control sin volver a escribir los datos |
| Seguridad | Aislamiento entre pacientes, médicos y administrador; respaldo, destrucción y restauración reales |
| Accesibilidad | axe WCAG 2.2 AA y sin desbordes en 390, 768 y 1440 px. No reemplaza una revisión con lector de pantalla |

## Pruebas manuales pendientes
Nadie las ha hecho todavía. Necesitan equipos reales y HTTPS.
- [ ] iPhone con Safari: permisos, cámara frontal y trasera, sonido, pantalla bloqueada y llamada entrante
- [ ] Android con Chrome: lo mismo, y cambio de cámara
- [ ] Datos móviles contra wifi; cambio de wifi a datos en plena llamada
- [ ] Dos operadores móviles distintos (obliga a usar TURN)
- [ ] Red de hospital o empresa que bloquee UDP
- [ ] Consulta completa de 30 minutos: calor, batería y consumo de datos
- [ ] Correos reales por SMTP: que lleguen y no caigan en no deseados
- [ ] Lector de pantalla (VoiceOver o TalkBack)
- [ ] Wompi real (solo se probó la pasarela simulada)
- [ ] Instalación en el servidor definitivo, con dominio y certificado

## Antes de atender a un paciente real
1. Habilitación en telemedicina y los dos puntos abiertos de [NORMATIVA.md](NORMATIVA.md).
2. Consentimiento y autorización de datos revisados y publicados como aprobados.
3. Registro médico, precio y cuenta bancaria en el panel.
4. Servidor instalado en limpio, respaldo copiado fuera y restauración ensayada ahí.
5. Las pruebas manuales de arriba y una prueba de seguridad externa.
6. Solo entonces, el médico pone `ATENCION_REAL=true`. La reserva sigue cerrada si falta el punto 2 o el 3.

## Fuera de esta versión
Consulta inmediata, varios médicos en una sala, comisiones, compartir pantalla, estadísticas, panel para incorporar médicos y grabación. No hay botones para ellas.

## Conocido
- Los recordatorios antes de la cita no existen: solo salen correos al reservar, confirmar, reprogramar y entregar.
- Las redes que solo permiten el puerto 443 no podrán usar TURN.
- El archivo «Datos para el consultorio» se importa con el cambio propuesto en `historiasclinicas_net` (rama `feature/telemedicina-paciente`).
