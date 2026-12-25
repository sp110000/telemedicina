# Telemedicina · historiasclinicas.net

Consultas médicas por videollamada, en el navegador y en tu propio servidor. Reserva, pago por transferencia, sala de espera, video entre dos, entrega de PDF y control.

**Estado: demostración.** `ATENCION_REAL=false` de fábrica. Antes de atender a un paciente real, lee [docs/ESTADO.md](docs/ESTADO.md) y [docs/NORMATIVA.md](docs/NORMATIVA.md).

## Probarla
Necesitas Docker y Docker Compose.

```sh
./demo.sh            # levanta todo con datos sintéticos en http://localhost:8080
./demo.sh correos    # lee los correos simulados
./demo.sh borrar     # apaga y borra la demostración
```

Al final imprime la contraseña. El médico y el administrador activan la verificación en dos pasos la primera vez.

1. En una ventana de incógnito: **Reservar**, llena los datos, acepta y sube cualquier imagen como comprobante.
2. En tu ventana normal: **Personal**, entra como `medico@ejemplo.test`, ve a **Pagos** y aprueba.
3. El paciente pulsa **Entrar a la consulta** (30 minutos antes de la hora), prueba su equipo y espera.
4. En **Consultas**, abre al paciente, **Abrir la videollamada** y **Admitir**.
5. Cierra la consulta y sube un PDF. El paciente lo descarga y reserva un control.

## Documentos
[Arquitectura](docs/ARQUITECTURA.md) · [Instalación](docs/INSTALACION.md) · [Seguridad](docs/SEGURIDAD.md) · [Normativa](docs/NORMATIVA.md) · [Costos](docs/COSTOS.md) · [Estado](docs/ESTADO.md)
