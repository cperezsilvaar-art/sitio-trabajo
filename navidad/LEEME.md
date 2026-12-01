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

### Modo demo vs. real
Hoy `config.js` tiene `ENDPOINT` vacío: es **modo demo**. Se ven 12 mensajes de ejemplo más los propios, y **cada celular ve solo lo suyo**. Para que todos compartan el mismo árbol:
1. Crear una planilla de Google → **Extensiones → Apps Script** → pegar `apps-script.gs`.
2. **Implementar → Nueva implementación → Aplicación web**. Ejecutar como: *Yo*. Acceso: *Cualquier persona*.
3. Copiar la URL `/exec` en `config.js` → `ENDPOINT`. Al hacerlo, los mensajes de ejemplo desaparecen.

**Moderación:** en la hoja `mensajes`, poner `FALSE` en la columna `visible` oculta el mensaje del árbol.
