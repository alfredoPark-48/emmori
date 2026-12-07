# Emmori Matcha — tienda online (prototipo funcional)

Aplicación de comercio electrónico construida con **Next.js 16** (App Router),
**React 19**, **TypeScript** y **Zustand** para el estado.

## Requisitos

- Node.js 20 o superior
- pnpm (este proyecto usa `pnpm-lock.yaml`)

## Cómo ejecutar

```bash
pnpm install
pnpm dev          # http://localhost:3000
```

Otros comandos:

```bash
pnpm build        # compilación de producción
pnpm start        # sirve la compilación de producción
pnpm lint         # ESLint
npx tsc --noEmit  # verificación de tipos
```

## Funciones

- Catálogo con filtros por categoría y precios definidos en `lib/products.ts`.
- Personalización por bebida: tipo de leche, cold foam y hielo.
- Carrito con cantidades y subtotal, con líneas separadas por personalización.
- Registro e inicio de sesión contra PostgreSQL, con contraseñas cifradas.
- Roles de cuenta: `guest` (cliente) y `admin` (acceso al panel).
- Checkout con datos de entrega a domicilio.
- Registro local de pedidos e historial del cliente.
- Panel de administración de demostración para cambiar estados.
- Diseño responsive para móvil y escritorio.
- Enlaces a Instagram y TikTok en el encabezado, el hero y el pie de página.
- Sección explicativa del flujo logístico.

## Personalización y precios

Cada bebida se configura antes de agregarse a la bolsa:

| Opción | Valores | Recargo |
| --- | --- | --- |
| Leche | Entera, Deslactosada, Light, Coco | — |
| Leche | Avena, Almendra | +$15 c/u |
| Cold foam | Sí / No | +$15 |
| Hielo | Con hielo / Sin hielo | — |

Los recargos se aplican por unidad. La misma bebida con distinta
personalización ocupa una línea separada en la bolsa; con la misma
personalización se agrupa y suma cantidad. Las reglas viven en
`lib/options.ts`.

## Cuentas y roles

Las cuentas y los pedidos viven en PostgreSQL (servicio `Postgres` en
Railway). Las migraciones corren solas la primera vez que la app consulta la
base, bajo un `pg_advisory_lock` y anotadas en `schema_migrations`, así que
no hay comando manual que correr y arrancar varias instancias a la vez es
seguro.

| Rol | Puede | Cuenta de prueba | Contraseña |
| --- | --- | --- | --- |
| `guest` | Comprar y ver sus pedidos | `guest@emmori.test` | `guest1234` |
| `admin` | Lo anterior y el panel de administración | `admin@emmori.test` | `admin1234` |

Quien se registra desde la web siempre queda como `guest`: el rol nunca se
lee de la petición. Para dar `admin` a alguien, cambia su fila en la base.

El rol se comprueba en el servidor en cada petición, no en el navegador: un
`guest` que llame directo a la API recibe 403. La copia del usuario que tiene
el navegador solo sirve para dibujar la interfaz.

## La bolsa

La bolsa vive en PostgreSQL, nunca en el navegador. Quien no ha entrado
tiene su propia bolsa, identificada por una cookie firmada de visitante; al
entrar, esa bolsa se suma a la de su cuenta y la del visitante se borra.

Esto importa en un equipo compartido: antes la bolsa quedaba en
`localStorage` y al cerrar sesión no se limpiaba, así que la siguiente
persona heredaba lo que había elegido la anterior. Ahora la bolsa pertenece a
la cuenta, se queda esperando ahí para la próxima vez, y en pantalla se vacía
al cerrar sesión.

| Ruta | Qué hace |
| --- | --- |
| `GET /api/cart` | Lee la bolsa; no crea nada, así una visita de paso no deja filas |
| `POST /api/cart` | Agrega una bebida (misma bebida y opciones = sube la cantidad) |
| `PATCH /api/cart` | Sube o baja de uno en uno; al llegar a cero se quita la línea |
| `DELETE /api/cart` | Vacía la bolsa |

El navegador manda qué bebida y con qué opciones; el servidor valida ambas
contra su catálogo. La misma bolsa se ve desde cualquier dispositivo donde se
entre con la cuenta.

## Pedidos

Al confirmar, el navegador manda **solo los datos de entrega**: las bebidas
salen de la bolsa que ya tiene el servidor y los precios de su catálogo, así
que la petición no puede elegir ni qué se pide ni cuánto cuesta. Leer la bolsa
y vaciarla ocurre dentro de la misma transacción que crea el pedido, de modo
que un doble envío no puede convertir una bolsa en dos pedidos.

Los importes se guardan en centavos como enteros, y el precio cobrado queda en
cada línea para que el historial sobreviva a un cambio de precios.

| Ruta | Quién | Qué hace |
| --- | --- | --- |
| `POST /api/orders` | sesión | Crea un pedido con la bolsa de la cuenta |
| `GET /api/orders` | sesión | Sus pedidos; todos si es `admin` |
| `PATCH /api/orders/:id` | `admin` | Cambia el estado |

Las contraseñas de prueba se pueden sobrescribir con `SEED_ADMIN_PASSWORD` y
`SEED_GUEST_PASSWORD` antes del primer arranque. **Son credenciales de
demostración: cámbialas antes de usar esto de verdad.**

## Dirección con autocompletado

El campo de dirección sugiere direcciones de Google Places mientras se
escribe. La llave vive solo en el servidor: el navegador consulta
`GET /api/places`, que es quien habla con Google, así que la llave nunca
viaja a la página.

Como cada consulta se cobra, la ruta exige sesión iniciada (el checkout ya
lo requiere), pide al menos 3 caracteres, limita a 40 búsquedas por minuto
por cuenta y el campo espera 300 ms sin teclear antes de consultar. Las
pulsaciones de una misma dirección comparten un `sessionToken`, que es como
Google las cobra como una sola búsqueda.

El campo sigue siendo un input normal: una dirección que Google no conoce se
escribe a mano y se envía igual, y si no hay llave configurada simplemente no
hay sugerencias. La lista se maneja con teclado (flechas, Enter, Escape) y se
anuncia como `combobox`.

### Variables

| Variable | Para qué |
| --- | --- |
| `DATABASE_URL` | Conexión a PostgreSQL. En Railway es `${{Postgres.DATABASE_URL}}`. |
| `GOOGLE_PLACES_API_KEY` | Sugerencias de dirección. Sin ella el campo funciona sin autocompletar. |
| `SESSION_SECRET` | Firma las cookies de sesión y de visitante. En Railway se genera con `${{secret(48)}}`. |

Para desarrollo local basta un PostgreSQL cualquiera; la conexión usa TLS
salvo contra `localhost` o la red interna de Railway, y respeta `sslmode` si
viene en la URL.

Sin `DATABASE_URL` la web funciona, pero las rutas de cuenta responden 503.

## Estructura

```
public/
  hero-cup.png        # recorte sin fondo del latte clásico, para el hero
  products/           # fotografía de producto (3:4) servida por next/image
app/
  api/auth/           # signup, login, logout, me
  api/cart/           # leer y modificar la bolsa
  api/places/         # sugerencias de dirección
  api/orders/         # crear, listar y actualizar pedidos
  layout.tsx          # fuentes (next/font), metadata, StoreProvider
  page.tsx            # composición de la página
  globals.css         # identidad visual completa
  icon.svg            # favicon
components/
  SiteHeader, Hero, Ticker, MenuSection, QuoteBand,
  InfoSection, SiteFooter                         # secciones
  CartDrawer, Overlay, Toast, Modal, ModalHost    # capas de interfaz
  modals/             # Auth, Account, Customize, Checkout, Confirmation, Orders, Admin
lib/
  server/
    auth.ts           # hash scrypt de contraseñas y firma de la sesión
    db.ts             # pool de PostgreSQL, migraciones y transacciones
    users.ts          # cuentas y cuentas de prueba
    orders.ts         # pedidos, validación y precios del servidor
    cart.ts           # bolsa por cuenta o por visitante, y su fusión
    places.ts         # sugerencias de dirección (Google Places)
    session.ts        # usuario de la petición, leído de la cookie
  products.ts         # catálogo
  types.ts            # tipos compartidos
  options.ts          # leches, cold foam, hielo y sus recargos
  storage.ts          # acceso a localStorage
  cart.ts, format.ts, whatsapp.ts
store/
  useStore.ts         # store Zustand (persist) + migración de claves antiguas
  StoreHydration.tsx  # rehidrata el store tras el montaje
```

## Configurar WhatsApp

El número del negocio se define por variable de entorno, no en el código:

```bash
cp .env.example .env.local
```

Edita `.env.local` y coloca el número con código de país, solo dígitos
(formato para México: `5215512345678`):

```
NEXT_PUBLIC_WHATSAPP_PHONE=5215512345678
```

Si queda vacío, el botón "Enviar pedido por WhatsApp" muestra un aviso en lugar
de abrir el enlace. No uses un número de ejemplo en producción.

> Las variables `NEXT_PUBLIC_*` quedan expuestas en el navegador. Es correcto
> para un número comercial público; nunca coloques credenciales ahí.

## Importante: límites de demostración

Esta versión usa `localStorage` del navegador. No es una base de datos
compartida ni un sistema seguro para producción:

- Las cuentas y pedidos existen solo en el navegador/dispositivo donde se crean.
- El carrito, la sesión y los pedidos se guardan juntos en `emmori_store`
  (middleware `persist` de Zustand). Los datos creados por la versión anterior
  se migran automáticamente desde `emmori_cart`, `emmori_user` y
  `emmori_orders` la primera vez que se abre la aplicación.
- Las contraseñas se guardan sin cifrar. No almacenes contraseñas reales ni
  datos bancarios.
- El pago en línea está representado como flujo de demostración; no procesa
  cargos.
- El panel de administración no tiene control de acceso: cualquier visitante
  puede abrirlo desde el pie de página.

## Antes de publicar como tienda real

1. Contratar/seleccionar hosting y dominio (Vercel es el despliegue natural
   para Next.js).
2. Conectar backend y base de datos (por ejemplo, Supabase), moviendo catálogo
   y pedidos a Route Handlers o Server Actions.
3. Implementar autenticación segura con contraseñas cifradas gestionadas por el
   proveedor.
4. Crear inventario y pedidos en servidor.
5. Integrar una pasarela de pago disponible en México (por ejemplo, Mercado Pago
   o Stripe), con credenciales de prueba y luego producción.
6. Validar pagos mediante notificaciones/webhooks en servidor.
7. Configurar WhatsApp Business y políticas de entrega, privacidad, cambios y
   cancelaciones.
8. Proteger el panel administrativo con roles y permisos.
