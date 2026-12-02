# Navidad y Año Nuevo · marcos de fotos y árbol de mensajes

Dirección: `https://cperezsilvaar-art.github.io/sitio-trabajo/navidad/`
(Para abrir directo el árbol: `.../navidad/#arbol`. Para precargar la tienda en el marco: `.../navidad/?t=Villa%20Devoto`.)

## 📸 Marcos para fotos
Seis marcos con los colores del guion de entrega (azul noche, dorado y rojo):
1. **¡Feliz Navidad!** · Familia Farmatodo, con moño rojo.
2. **Esta farmacia es un hogar** · casa con corona y pinos (como el pin navideño).
3. **Gracias por este año** · estilo polaroid.
4. **Cerramos el año como equipo** · rojo con copos de nieve.
5. **¡Feliz 2027!** · fuegos artificiales y el deseo "Que este nuevo año nos encuentre unidos…".
6. **Me llevo de este año…** · la persona escribe su palabra del año (el "Momento de compartir" del guion).

La tienda que se escribe aparece al pie del marco. Se usa la cámara del celular, con cuenta 3-2-1, o una foto de la galería. Se guarda o se comparte directo. **Las fotos no se suben a ningún lado.**

## 🎄 Árbol de mensajes
Cada colaborador escribe un mensaje (de, tienda, para quién, hasta 220 caracteres) y elige el color de su esfera. La esfera queda colgada en el árbol y al tocarla se lee como una tarjeta navideña. Abajo está la lista de mensajes, con filtro por tienda. Hay un filtro básico de malas palabras.

### 💌 Avisale por WhatsApp
Al colgar su mensaje, la persona ve **"Avisale por WhatsApp"**. Se abre WhatsApp con un texto listo ("¡Hola Lara! 🎄 Te dejé un mensaje en nuestro árbol de Navidad. Abrilo acá 👉 link") para mandárselo al compañero. El link abre el sitio con **"💌 ¡Te dejaron un mensaje en el árbol!"** y la esfera como tarjeta, con un botón para **responderle**.

## ⚠️ Conectar la planilla (obligatorio para usarlo)
Los árboles arrancan **vacíos**. Hasta que se conecte la planilla, cada mensaje queda solo en el celular de quien lo escribe y los links de WhatsApp no le muestran nada al otro. **Una sola planilla sirve para los dos sitios** (tiendas y oficina comparten el árbol):
1. Crear una planilla de Google → **Extensiones → Apps Script** → borrar lo que haya y pegar `navidad/apps-script.gs` → Guardar.
2. **⚙ Configuración del proyecto → Propiedades de la secuencia de comandos → Agregar propiedad**: `CLAVE_ADMIN` = una clave solo para vos (es la del panel de moderación).
3. **Implementar → Nueva implementación → ⚙ Tipo: Aplicación web**. Ejecutar como: *Yo*. Quién tiene acceso: *Cualquier persona* → **Implementar** → autorizar con tu cuenta.
4. Copiar la URL que termina en `/exec` y pegarla en **`navidad/config.js` → `ENDPOINT`** (único lugar; la oficina la toma de ahí).

## 🛡️ Email corporativo y moderación
- Para colgar un mensaje hay que poner un **email corporativo** (`@farmatodo.com`, se cambia en `navidad/config.js → EMAIL_DOMINIOS` y en `apps-script.gs → DOMINIOS`). El email **no se muestra** en el árbol ni viaja a los celulares: queda solo en la planilla.
- **Panel de moderación:** `https://cperezsilvaar-art.github.io/sitio-trabajo/navidad/admin.html` → entrar con `CLAVE_ADMIN`. Muestra todos los mensajes con el email de quien los escribió, buscador, y botones **Ocultar / Volver a mostrar / Eliminar / Escribirle**.
- También se puede moderar directo en la hoja `mensajes`: `FALSE` en `visible` oculta; borrar la fila elimina.
