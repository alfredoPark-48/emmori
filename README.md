# Emmori Matcha — tienda online (prototipo funcional)

## Cómo abrir
1. Descomprime `emmori_matcha_web.zip`.
2. Abre `index.html` en Chrome, Safari o Firefox.
3. Para una mejor experiencia de desarrollo, puedes usar la extensión Live Server de VS Code.

## Funciones de esta primera versión
- Catálogo con filtros y precios editables en `app.js`.
- Carrito con cantidades y subtotal.
- Registro e inicio de sesión de demostración.
- Checkout con datos de entrega a domicilio.
- Registro local de pedidos e historial del cliente.
- Panel de administración de demostración para cambiar estados.
- Diseño responsive para móvil y escritorio.
- Sección explicativa del flujo logístico y las 7 C.

## Importante: límites de demostración
Esta versión usa `localStorage` del navegador. No es una base de datos compartida ni un sistema seguro para producción:
- Las cuentas y pedidos existen solo en el navegador/dispositivo donde se crean.
- No almacenes contraseñas reales ni datos bancarios.
- El pago en línea está representado como flujo de demostración; no procesa cargos.
- El botón de WhatsApp requiere configurar el número comercial en `app.js`.

## Configurar WhatsApp
En `app.js`, dentro de la función `checkout`, busca:
`const phone="";`
Sustituye el valor vacío por el número del negocio con código de país, solo dígitos. Ejemplo de formato para México: `5215512345678`. No uses un número de ejemplo en producción.

## Antes de publicar como tienda real
1. Contratar/seleccionar hosting y dominio.
2. Conectar backend y base de datos (por ejemplo, Supabase).
3. Implementar autenticación segura con contraseñas cifradas gestionadas por el proveedor.
4. Crear inventario y pedidos en servidor.
5. Integrar una pasarela de pago disponible en México (por ejemplo, Mercado Pago o Stripe), con credenciales de prueba y luego producción.
6. Validar pagos mediante notificaciones/webhooks en servidor.
7. Configurar WhatsApp Business y políticas de entrega, privacidad, cambios y cancelaciones.
8. Proteger el panel administrativo con roles y permisos.

## Archivos
- `index.html`: estructura de la tienda.
- `styles.css`: identidad visual y adaptación móvil.
- `app.js`: catálogo, carrito, registro demo, pedidos y panel demo.
