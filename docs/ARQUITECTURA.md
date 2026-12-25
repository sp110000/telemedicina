# Arquitectura

```
Navegador ──HTTPS y WSS──> Caddy ──> Aplicación (Next.js + /ws) ──> PostgreSQL
    │                                       └──> archivos cifrados en disco
    └──UDP/TCP 3478──> coturn (solo si no hay camino directo)
    └──WebRTC directo──> el otro navegador
```

- **Un proceso.** Next y la señalización WebSocket comparten proceso. Las salas viven en memoria; si se reinicia, los navegadores vuelven a conectarse y la llamada sigue. Por eso solo corre una copia de la aplicación.
- **Video entre dos**, sin servidor de medios. El médico siempre ofrece y el paciente responde: nunca chocan dos ofertas. Si se cae la red, el médico reinicia ICE cada 7 segundos y a la cuarta rearma la conexión.
- **Nada pasa antes de admitir.** El servidor no retransmite señales ni entrega credenciales TURN hasta que el médico admite. La prueba previa recibe sus propias credenciales, solo con la sala abierta.
- **Reservas.** Una restricción de exclusión de PostgreSQL impide dos citas cruzadas aunque el código falle. Un candado por médico cuida el máximo diario y las vacaciones.
- **Pagos.** Una sola función cambia el estado, con la fila bloqueada, y lo audita. Los avisos de Wompi son idempotentes por transacción y estado.
- **Pacientes sin contraseña.** Un enlace de un solo uso abre una sesión de 12 horas. Quien acaba de reservar solo ve esa cita, porque todavía no probó que el correo sea suyo.
- **Consultorio.** No hay conexión entre los dos sistemas. El médico descarga «Datos para el consultorio», los trae al crear la ficha, hace la historia y los documentos allá, y sube el PDF firmado aquí.

## Grabación: preparada, no construida
Si algún día se exige, hay lugar para ella sin rehacer nada: una autorización por cita de paciente y médico en una tabla nueva, `MediaRecorder` en el navegador del médico sobre los dos flujos, y un archivo de clase nueva que pasa por el mismo cifrado (`archivos.ts`). Habría que subir por partes, definir retención e incluirla en la historia. No existe ningún código de grabación.
