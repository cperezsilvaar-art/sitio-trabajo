# Navidad y Año Nuevo · marcos de fotos y árbol de mensajes

Dirección: `https://cperezsilvaar-art.github.io/sitio-trabajo/navidad/`
(Para abrir directo el árbol: `.../navidad/#arbol`. Para precargar la tienda en el marco: `.../navidad/?t=Villa%20Devoto`.)


## 🎬 Intro tipo video (≈29 s)
Al entrar se ve una intro con música **motivacional** (pop/dance, no la típica de Navidad), generada en el navegador (sin derechos de autor). Mensaje: *365 días abriendo las puertas → Detrás de cada mostrador hay alguien que no afloja → Eso no es suerte. Es… **EQUIPO** → ¡Gracias! → Vamos por un 2027 todavía más grande*. Después, el menú: **Sacá tu foto** / **Dejá un mensaje** / ver el árbol. Los textos están en `navidad/index.html` (cada escena dice en qué compás aparece, `data-b`). Para entrar sin intro: `.../navidad/#arbol` o `#marcos`.
## 📸 Marcos para fotos
Seis marcos con los colores del guion de entrega (azul noche, dorado y rojo):
1. **¡Feliz Navidad!** · Familia Farmatodo, con moño rojo.
2. **Esta farmacia es un hogar** · casa con corona y pinos (como el pin navideño).
3. **Gracias por este año** · estilo polaroid.
4. **Cerramos el año como equipo** · rojo con copos de nieve.
5. **¡Feliz 2027!** · fuegos artificiales y el deseo "Que este nuevo año nos encuentre unidos…".
6. **Me llevo de este año…** · la persona escribe su palabra del año (el "Momento de compartir" del guion).

La tienda que se escribe aparece al pie del marco. Se usa la cámara del celular, con cuenta 3-2-1, o una foto de la galería. Se guarda o se comparte directo. **Las fotos no se suben a ningún lado.**

## 🎄 Árbol de mensajes: se cuelga solo si lo acepta un gerente o senior
Hay **dos árboles separados** que no se mezclan: el de **tiendas** (este sitio) y el de la **oficina corporativa** (`oficina/`).

1. **Escribir:** en tiendas cualquiera escribe (nombre, tienda, para quién y color de esfera) **sin email**, y **elige uno de los mensajes predeterminados** (no hay texto libre; la lista está en `navidad/config.js → MENSAJES`). La esfera muestra **De:** y **Para:**. En la oficina hace falta email corporativo. Hay un filtro básico de malas palabras.
2. **Mandar por WhatsApp (sí o sí):** el mensaje **no** se cuelga solo: queda "esperando" y la persona ve **"Último paso: mandalo por WhatsApp"**. El link lleva un código secreto, así nadie puede abrir ni decidir sobre mensajes ajenos.
3. **Colgar o eliminar:** quien abre el link ve el mensaje como tarjeta y elige **🎄 Colgarlo en el árbol** o **🗑 Eliminarlo**. En **tiendas**, para decidir tiene que poner su **email corporativo**, o sea, lo hacen los **gerentes y seniors**. En **oficina** decide directamente quien lo recibe (`oficina/config.js → APRUEBA_GERENTE: false`). Quien no tiene email ve **"Reenviáselo a tu gerente por WhatsApp"**.
4. Quien escribió ve en **📨 Mis mensajes enviados** si su mensaje está esperando, ya cuelga o no fue colgado, y puede reenviarlo.

## 📱 Sin planilla (como está hoy) o con planilla (opcional)
- **Sin planilla** (`ENDPOINT` vacío): funciona igual. El mensaje viaja **completo dentro del link de WhatsApp**. Quien lo recibe lo cuelga o elimina (con email corporativo) y queda en **el árbol de su celular**. No hay árbol compartido entre todos ni panel de moderación, pero tampoco hay que instalar nada.
- **Con planilla** (opcional, más adelante): todos ven **el mismo árbol** de su sitio, y RRHH puede moderar desde `admin.html`. Los pasos para conectarla:
1. Crear una planilla de Google → **Extensiones → Apps Script** → borrar lo que haya y pegar `navidad/apps-script.gs` → Guardar.
2. **⚙ Configuración del proyecto → Propiedades de la secuencia de comandos → Agregar propiedad**: `CLAVE_ADMIN` = una clave solo para vos (es la del panel de moderación).
3. **Implementar → Nueva implementación → ⚙ Tipo: Aplicación web**. Ejecutar como: *Yo*. Quién tiene acceso: *Cualquier persona* → **Implementar** → autorizar con tu cuenta.
4. Copiar la URL que termina en `/exec` y pegarla en **`navidad/config.js` → `ENDPOINT`** (único lugar; la oficina la toma de ahí).

## 🛡️ Email corporativo y moderación
- Para **colgar o eliminar** un mensaje hay que poner un **email corporativo** (`@farmatodo.com`, se cambia en `navidad/config.js → EMAIL_DOMINIOS` y en `apps-script.gs → DOMINIOS`). En la oficina también se pide para escribir. Los emails **no se muestran** en el árbol: quedan solo en la planilla (columnas `email` = quien escribió, `decidio` = quien lo colgó).
- **Panel de moderación:** `https://cperezsilvaar-art.github.io/sitio-trabajo/navidad/admin.html` → entrar con `CLAVE_ADMIN`. Muestra los mensajes de los dos árboles (filtro tiendas/oficina), su estado (colgado, esperando u oculto), quién lo colgó, un buscador y botones **Ocultar / Colgar ya / Eliminar / Escribirle**.
- También se puede moderar directo en la hoja `mensajes`: columna `estado` = `visible` / `pendiente` / `oculto`; borrar la fila elimina.
