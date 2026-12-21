# neoGI móvil · Piloto de Cultura

El cliente usa las cuentas de GI Cultura V2 y consulta sus datos en el momento. No copia contactos ni reemplaza tablas. Se actualiza cada 5,5 segundos mientras está visible. No contiene mensajes simulados ni usuarios de prueba.

## Instalar el piloto

1. Abrí la carpeta neogi en Visual Studio Code. Usá Node 22 o 24 con npm. Ejecutá npm ci y después npm test y npm run build. La prueba usa una instancia temporal de PostgreSQL en memoria. No envía datos a GI.
2. Verificá el proyecto de Supabase GI Cultura V2, las columnas reales de profiles, entries, areas y spaces, y la vigencia de las políticas de acceso de GI. Ejecutá db/instalar.sql una sola vez en el editor SQL de ese proyecto. Se crea el esquema privado neogi y la función public.neogi_v1. La transacción falla si el esquema ya existe. Para un piloto acotado revisá quién figura como perfil activo. Todos los perfiles activos pueden ver los nombres de los demás activos y crear grupos. Los mensajes se limitan a integrantes. No hay alta pública de usuarios desde la app.
3. Desplegá la carpeta neogi como proyecto independiente en Vercel. Usá la rama neogi-movil y la carpeta raíz neogi si importás el repositorio completo. La rama main de GI no contiene este piloto. Otra opción es ejecutar npx vercel desde esta carpeta y vincular un proyecto nuevo. Nunca lo enlaces con la producción actual de GI.
4. Para habilitar Web Push generá un par propio de claves VAPID en un equipo de confianza con npx web-push generate-vapid-keys. Cargá VAPID_PUBLIC_KEY y VAPID_PRIVATE_KEY en las variables de producción del proyecto nuevo. Guardá la privada como sensible. No pegues credenciales en el chat, el repositorio ni el cliente. Conservá ambas para futuras versiones. El servidor usa la privada también para proteger los destinos. Si la reemplazás, los dispositivos deberán volver a suscribirse. Ajustá el contacto VAPID en api/push.js al dominio de producción y volvé a desplegar.
5. El archivo config.json contiene únicamente la URL y la clave publicable de Supabase. Las claves de servicio no corresponden al navegador. El acceso a las consultas de GI depende de las políticas existentes. Validá dos perfiles antes de ampliar el piloto.

## Probar en dos teléfonos

- Android. Abrí la URL de producción en Chrome y elegí Instalar aplicación o Agregar a pantalla principal.
- iPhone con iOS 16.4 o superior. En Safari elegí Compartir y Agregar a inicio. Abrí la app desde el ícono.
- Ingresá con una cuenta de GI distinta en cada teléfono. En el botón de información elegí Activar notificaciones, permití los avisos y elegí Probar aviso. Revisá el sonido y las insignias en los ajustes del teléfono.
- Creá una conversación con el botón de edición. Con el segundo celular bloqueado, enviá un mensaje desde el primero. Verificá la recepción, la apertura desde el aviso y la reducción del contador al leer. El teléfono controla la insignia y el sonido.
- Convertí el mensaje en pedido. Probá con el responsable la secuencia de toma, retiro, entrega y devolución. Verificá que una tercera cuenta ajena al chat no pueda leerlo.
- En NEO consultá Agenda, Dependencias, Espacios, Pendientes GI o Mis pedidos. Las respuestas son privadas, usan filtros fijos y muestran hasta 30 registros de GI. Los cambios en GI se reflejan al volver a consultar.

## Alcance

Los mensajes, las lecturas y los traslados se guardan en Supabase. Los pedidos se gestionan dentro de neoGI. Las fichas de GI se actualizan desde la aplicación original. Esta versión admite texto. No incluye archivos, transcripción, edición del inventario ni gestión de miembros tras crear un grupo. Los avisos son genéricos. Puede fallar la entrega de un aviso aunque el mensaje quede guardado. No hay reintentos en segundo plano ni garantía de sonido. Evitá datos sensibles durante el piloto.
