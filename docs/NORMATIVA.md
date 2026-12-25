# Normativa colombiana

Revisado el 25 de diciembre de 2026. Es una lectura técnica, no un concepto jurídico. **No afirma que la plataforma cumpla la norma.** Las resoluciones 1644 y 2080 se leyeron en los PDF oficiales (son imágenes, pasadas a texto); la 2313, en una copia publicada por terceros.

## Implementado
| Tema | Norma | Qué hace la plataforma |
|---|---|---|
| Consentimiento | Res. 1644/2026, art. 7 | Versión, fecha, texto exacto, huella y revocación. La autorización de datos se acepta aparte. Representante y asentimiento en menores. **El texto es un borrador** |
| Identificación | 1644, art. 13 | El paciente ve nombre, título y registro del médico; el médico marca que vio el documento |
| Teleconsulta sincrónica | 1644, art. 18 | Audio y video en tiempo real, espera, prueba previa de cámara, micrófono y red |
| Seguridad de la plataforma | 1644, arts. 22 y 24 | Cifrado, dos pasos, permisos por persona, registro de accesos, respaldo y recuperación probados |
| Requisitos mínimos | 1644, art. 24.8 | Se informan antes y se comprueba el equipo; funciona en el navegador del celular |
| Fallas y urgencias | 1644, art. 7 | Reconexión, celular a la vista del médico, reprogramación sin cobro, aviso del 123 |
| Entrega de documentos | 1644, arts. 13 y 18 | PDF firmado hecho en el consultorio, con descarga registrada |

## Pendiente
| Tema | Qué falta |
|---|---|
| Fórmula electrónica (1644, art. 20) | Se hace y se firma en el consultorio, no aquí |
| Interoperabilidad (1644, art. 39; Res. 866/2021 y 1888/2025) | Depende del consultorio y de su conexión con el Ministerio |
| RIPS y factura electrónica (1644, art. 37) | La plataforma registra el pago, pero no factura ni genera RIPS |
| Hora legal (1644, art. 22) | Sincronizar el servidor con la hora legal del INM y dejar constancia |
| Apoyos para personas con discapacidad (1644, art. 7) | No hay intérprete ni subtítulos: se acuerda por fuera |
| Tratamiento de datos (Ley 1581/2012) | Política publicada, canal de reclamos y revisar el registro de bases (RNBD) |
| Conservación de la historia (Res. 1995/1999, 839/2017; Ley 2015/2020) | La historia vive en el consultorio. Hay que respaldarla allá y anexar el consentimiento |

## Debe confirmar un abogado o la secretaría de salud
1. **Habilitación.** Res. 3100/2019: hay que declarar la modalidad de telemedicina en el REPS. La transición de 12 meses del art. 43 de la 1644 es solo para quien **ya** estaba habilitado en telemedicina.
2. **Cambios a la 3100.** La Res. 1732/2026 fue revocada por la 2080 (8 de septiembre de 2026), así que rige la 3100. La Res. 2313 (5 de octubre) solo amplía plazos de autoevaluación en 16 departamentos; no exime de habilitarse.
3. Texto del consentimiento, política de datos y si puedes alojar datos de salud fuera de Colombia.
4. Vigencia y alcance de las leyes 1419/2010, 1581/2012 y 2015/2020 y de las resoluciones 1995, 839, 866, 1888 y 948: aquí se citan, pero **no se comprobaron en la fuente oficial**.
5. Póliza de responsabilidad que incluya telemedicina.

## Dos puntos abiertos que no resolvimos

### 1. Certificación o validación técnica (arts. 22 y 24)
El art. 22 pide un documento de certificación o validación «emitida por el **desarrollador** o autoridad competente» y además «certificaciones de seguridad». El art. 24 pide videollamada «debidamente licenciada, con certificación de seguridad e integridad», y acepta acreditarla con estándares, auditorías, pruebas de seguridad u otros.

**La duda:** aquí el desarrollador y el prestador son la misma persona. El texto permite leer que tú puedes emitir la validación, pero no dice si basta tu propia firma ni qué valida la secretaría en una visita.
**Qué preguntar:** ¿sirve una validación propia con pruebas y una auditoría externa, o exigen un tercero acreditado?
**Qué ayuda hoy:** las pruebas automáticas, `SEGURIDAD.md` y el ensayo de restauración son evidencia, no una certificación. Lo prudente es contratar una prueba de seguridad externa.

### 2. Opción de grabación (parágrafo del art. 24)
Dice que «la plataforma tecnológica debe contar con la opción de grabación». Cada prestador decide cuándo graba, con permiso del usuario y del profesional, y el archivo entra a la historia.

**La duda:** pediste no grabar. Aun si nunca grabas, el texto exige que la **opción** exista, y hoy no existe.
**Qué preguntar:** ¿basta una política escrita de no grabar, o la función debe estar disponible?
**Qué hay hoy:** solo el diseño, en [ARQUITECTURA.md](ARQUITECTURA.md). Si la respuesta es que debe existir, hay que construirla antes de atender.

## Fuentes
[Res. 1644 de 2026](https://www.minsalud.gov.co/Normatividad_Nuevo/Resoluci%C3%B3n%20No%201644%20de%202026.pdf) · [Res. 2080 de 2026](https://www.minsalud.gov.co/Normatividad_Nuevo/Resoluci%C3%B3n%20No%202080%20de%202026.pdf) · [Res. 2313 (Cerlatam)](https://www.cerlatam.com/normatividad/minsalud-resolucion-2313-de-2026-05-oct-26/) · [Res. 2313 (Consultorsalud)](https://consultorsalud.com/habilitacion-de-ips-resolucion-002313-2026/)
