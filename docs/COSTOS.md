# Costos

El programa no paga licencias ni servicios por consulta. Lo que cuesta es tenerlo encendido y conectado. Precios vistos el 25 de diciembre de 2026 en sitios de terceros: confírmalos con cada proveedor.

## Consumo de una consulta de 20 minutos
Tope configurado: 1,2 Mb/s de video por sentido, más el audio (cerca de 0,05 Mb/s).

| | Cada participante | Servidor |
|---|---|---|
| Directa | hasta unos 190 MB de subida y 190 de bajada | casi nada |
| Por TURN | lo mismo | hasta unos 380 MB de entrada y 380 de salida |
| Bajo consumo (0,2 Mb/s) | cerca de 40 MB y 40 MB | cerca de 75 y 75 MB por TURN |

Son cálculos a partir del tope, no mediciones. Con 200 consultas al mes, todas por TURN, saldrían unos 76 GB: caben en cualquier plan de los de abajo.

## Opción A: servidor alquilado (la recomendada)
| Rubro | Costo |
|---|---|
| Servidor de 2 GB y 1 núcleo | cerca de US$12 al mes en DigitalOcean, con 2 TB de tráfico |
| Servidor de 4 GB y 2 núcleos en Europa | cerca de €5,5 al mes en Hetzner. Más lejos: suma retardo en llamadas por TURN |
| Copia de respaldo en otro lugar | US$0 a 5 al mes |
| Dominio | ya lo tienes: es un subdominio |
| Certificado HTTPS | gratis |
| Correo | gratis con Gmail, con tope diario de envíos |

Trae IP pública fija, buena subida y energía garantizada. Revisa con tu abogado lo de guardar datos de salud fuera de Colombia.

## Opción B: tu propio equipo
| Rubro | Qué pasa |
|---|---|
| Electricidad | Un miniequipo de 15 W gasta 11 kWh al mes; un computador de 80 W, 58 kWh. Multiplica por la tarifa de tu recibo |
| IP pública | La mayoría de planes de hogar usan **CGNAT**: nadie puede llegar a tu equipo y ni la página ni TURN funcionan. Compara la IP WAN del router con la que muestra un sitio de «cuál es mi IP»; si son distintas, tienes CGNAT |
| IP fija | Pídela al operador; suele venir en planes empresariales |
| Subida | Reserva 3 Mb/s libres por consulta en TURN |
| Fallas | Sin luz o internet no hay consultas: necesitas UPS, y tú eres el soporte |

No es gratis: cambias una mensualidad por electricidad, equipo y tu tiempo. Conviene para probar, no para atender.

## Otros
Transferencia bancaria: sin comisión de la plataforma. Wompi cobra por transacción si algún día lo enciendes. Aparte quedan el abogado, la habilitación, la validación técnica y la póliza: no los estimamos porque dependen de cotizaciones.

Fuentes: [DigitalOcean](https://www.digitalocean.com/pricing/droplets), [VPSBenchmarks](https://www.vpsbenchmarks.com/hosters/digitalocean/plans/63), [Hetzner](https://www.hetzner.com/cloud/cost-optimized), [Findstack sobre el aumento de Hetzner](https://findstack.com/resources/hetzner-price-increase-2026).
