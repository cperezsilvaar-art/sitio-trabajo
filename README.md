# sitio-trabajo
Coordinador de Recursos Humanos - Farmatodo

Sitio web del **Área 3 · Operaciones** con estas secciones:

1. **Organigrama dinámico por tienda**: Gerente de Tienda arriba con el Director Técnico al costado; debajo los APV Senior, luego los Asistentes de Piso de Venta y, abajo, Dermo y Asesoras. Las tarjetas se arrastran entre niveles o se tocan para cambiar el puesto o mover a otra tienda.
2. **Minuta semanal**: cada viernes se carga una minuta con 9 bloques (Capacitación, Ausentismo y licencias, Casos críticos, Sanciones disciplinarias, Bajas, Movimientos internos, Reuniones con colaboradores, Horas extras de la semana, Ingresos). Queda todo el historial, con buscador.
3. **Casos críticos**: tablero de ausentismo desde agosto 2026 (enfermedad, ART, enfermedad de familiar y ausencias injustificadas; sin vacaciones ni licencias pagas): participación de cada tienda, días por mes y ranking de colaboradores. Los datos se cargan cifrados junto con el resto.
4. **Vacaciones**: temporada diciembre a abril por tienda. Flujo semana a semana de cada colaborador (vacaciones, licencias, coberturas entre tiendas, incorporaciones previstas), presentes por posición, con cuántos abre la tienda y gente por franja horaria según los turnos. Alertas cuando no queda farmacéutico o responsable. Botón **Confirmar** para que el Gerente de Operaciones dé el OK por tienda (si después se cambia algo, pide reconfirmar).
5. **Manual**: guía de uso de todo el sitio, dentro del mismo sitio.

## Mis notas privadas (solo modo editor)
Con el token cargado aparece **🔒 Abrir mis notas y pendientes**. Se usa una **clave propia, distinta a la del sitio** (la primera vez que la ingresás se crea la libreta). Permite:
- En cada tarjeta: anotaciones del colaborador (**Pedido**, **Mención** o **Nota**). Los pedidos se tildan cuando se resuelven.
- En cada tienda: un panel con todos los pendientes de esa sucursal, más notas generales de la tienda.
- Las tarjetas muestran un número naranja con los pedidos abiertos.

Se guardan cifradas en `data/notas.enc.json` con esa clave: el gerente no las ve ni puede abrirlas. Si se pierde la clave, las notas no se pueden recuperar.

## Privacidad
Los datos (nómina y minutas) **se guardan cifrados** en `data/data.enc.json` (AES-256-GCM, clave derivada de la contraseña con PBKDF2). Sin la contraseña no se puede leer nada, aunque el repositorio o el sitio sean públicos. La nómina original en Excel **no** se sube al repositorio, ni los CUIL.

## Cómo publicarlo (una sola vez)
1. Unir esta rama a `main`.
2. En GitHub: **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)`**.
   (En cuentas gratuitas GitHub Pages requiere que el repositorio sea público; los datos siguen cifrados.)
3. La dirección queda en `https://cperezsilvaar-art.github.io/sitio-trabajo/`. Esa dirección + la contraseña es todo lo que necesita el gerente.

## Modo editor (para cargar minutas y publicar cambios)
1. En GitHub: **Settings (de tu perfil) → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
   - Repository access: *Only select repositories* → `sitio-trabajo`.
   - Permissions → Repository permissions → **Contents: Read and write**.
2. En el sitio: ⚙︎ **Configuración** → pegar el token → *Guardar token*. Queda guardado solo en ese navegador.
3. Cargás la minuta (o mové gente del organigrama) y tocás **Publicar cambios**. En 1–2 minutos lo ve el gerente.

Sin token, los cambios en el organigrama se guardan solo en ese dispositivo.

Desde Configuración también se puede **cambiar la contraseña** y **descargar un respaldo**.

## Juego "La farmacia que queremos" (carpeta `farmacia/`)
Versión jugable de la infografía de Operaciones, con QR por tienda, ranking con ganador semanal y panel de seguimiento. Es independiente del resto del sitio y no requiere contraseña. Ver [`farmacia/LEEME.md`](farmacia/LEEME.md).

## Navidad y Año Nuevo (carpeta `navidad/`)
Marcos de fotos navideños y un árbol donde cada colaborador deja mensajes para sus compañeros. No requiere contraseña. Ver [`navidad/LEEME.md`](navidad/LEEME.md).

## Navidad · Oficina corporativa (carpeta `oficina/`)
Intro tipo video con música original (~29 s) y después dos opciones: sacarse una foto con marco navideño o dejar un mensaje en el árbol para un área o un compañero. Reutiliza el código de `navidad/`. Ver [`oficina/LEEME.md`](oficina/LEEME.md).
