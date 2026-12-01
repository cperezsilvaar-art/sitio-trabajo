# La farmacia que queremos · juego con QR

La infografía de Operaciones convertida en un juego para el celular. Se entra escaneando el QR que se pega en la trastienda.

- **Juego:** `farmacia/index.html` → `https://cperezsilvaar-art.github.io/sitio-trabajo/farmacia/`
- **Panel (para RRHH/Operaciones):** `farmacia/panel.html`

## Las 4 misiones (todas sacadas de la infografía)
| Misión | Bloque de la infografía | Mecánica |
|---|---|---|
| 1 · ¿Qué conducta es? | 5 conductas de servicio | Situaciones reales: hay que elegir cuál de las 5 conductas aplica. |
| 2 · ¿Listo para el cliente? | Estándar operacional (8 áreas + regla de oro) | Tarjetas tipo swipe con contrarreloj: listo / no listo. |
| 3 · La góndola perfecta | Estándar comercial | Encontrar 5 errores en una góndola (hueco "0", sin precio, mal frenteo, fuera de planograma, oferta vencida). Cambian de lugar en cada partida. |
| 4 · Levantá la tienda | 5 pilares de la operación | Cada pilar bien elegido levanta una columna del templo "Operación excelente". |

Cada misión da hasta 100 puntos (400 en total) y de 1 a 3 estrellas. Al completar las 4 se ilumina la ecuación "Servicio + Estándar operacional + Estándar comercial + 5 pilares = La farmacia que queremos" y aparece un certificado para compartir.

## Ganador/a de la semana
- La semana va de **lunes a domingo**. El lunes el ranking arranca de cero.
- Puntaje semanal = la suma del **mejor resultado de cada misión** jugado esa semana (máx. 400). Así rejugar sirve para mejorar, pero no gana quien juega más veces.
- **Empate:** gana quien llegó primero a ese puntaje.
- En el juego se ve quién va ganando, el top 8 de personas y tiendas, y la cuenta regresiva al cierre.
- En el panel: el ganador de la semana, el **historial de ganadores** y el botón **Generar reconocimiento** (diploma listo para imprimir).

## Qué se mide (quién entra más)
Cada ingreso, misión terminada y puntaje se registran con nombre, tienda, puesto y si entró por QR. El panel muestra: ingresos, personas únicas, tiendas activas, % por QR, **quién entra más**, ingresos por tienda y por día, y se puede descargar todo en CSV.

**QR por tienda:** en el panel elegís la tienda e imprimís su cartel. El QR lleva `?t=NombreTienda`, así la tienda queda precargada y sabés desde qué trastienda escanean. `qr.png` / `qr.svg` es el QR general, sin tienda.

## Modo demo vs. datos reales
Hoy `config.js` tiene `ENDPOINT` vacío: es **modo demo**. El ranking y el panel muestran jugadores de ejemplo más lo jugado en ese navegador, y no se comparte nada entre celulares.

Para tener datos reales (gratis, con Google Sheets):
1. Crear una planilla de Google → **Extensiones → Apps Script** → pegar `apps-script.gs`.
2. **Configuración del proyecto → Propiedades de la secuencia de comandos** → agregar `CLAVE_PANEL` con una clave.
3. **Implementar → Nueva implementación → Aplicación web**. Ejecutar como: *Yo*. Acceso: *Cualquier persona*.
4. Copiar la URL `/exec` en `config.js` → `ENDPOINT`.
5. Ajustar en `config.js` la lista de `TIENDAS` y `ROLES`.

Desde ahí cada evento queda como una fila en la hoja `eventos`, y el panel pide la clave.

## Privacidad
Solo se guardan nombre, tienda, puesto y puntajes (nada de CUIL ni datos personales sensibles). En el juego el ranking muestra el nombre y la inicial del apellido. Los nombres completos solo se ven en el panel, que pide clave.
