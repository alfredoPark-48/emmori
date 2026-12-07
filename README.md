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

| Rol | Puede | Cuenta de prueba |
| --- | --- | --- |
| `guest` | Comprar y ver sus pedidos | `guest@emmori.test` |
| `admin` | Lo anterior y el panel de administración | `admin@emmori.test` |

En local las contraseñas son `guest1234` y `admin1234`, y no hay nada que
configurar. En producción esas no sirven: las contraseñas del repositorio
dejarían el panel —y con él el nombre, el teléfono y la dirección de cada
cliente— al alcance de cualquiera que lea el código. Allí cada cuenta se crea
solo si su contraseña llega por `SEED_ADMIN_PASSWORD` o
`SEED_GUEST_PASSWORD`; si falta, la cuenta no se crea y queda un aviso en el
registro. En Railway conviene generarlas con `${{secret(32)}}`, que las deja
escritas en el panel sin que pasen por ningún otro lado.

Quien se registra desde la web siempre queda como `guest`: el rol nunca se
lee de la petición. Para dar `admin` a alguien, cambia su fila en la base.

El rol se comprueba en el servidor en cada petición, no en el navegador: un
`guest` que llame directo a la API recibe 403. La copia del usuario que tiene
el navegador solo sirve para dibujar la interfaz.

## La cuenta

Desde «Mi cuenta» se cambian nombre, apellido, teléfono y correo, y se
elige una contraseña nueva. Todo pasa por `PATCH /api/auth/me`, que valida
en el servidor: el navegador nunca decide qué es válido.

El nombre y el teléfono se cambian sin más. El correo y la contraseña no:
cualquiera de los dos basta para quedarse con la cuenta, así que piden la
contraseña actual. Una sesión robada sigue siendo una sesión robada, pero no
se convierte en permanente. El formulario solo pide esa contraseña cuando de
verdad hace falta.

El teléfono se guarda en dígitos, así que `55 1234 5678`, `(55) 1234-5678`
y `+52 55 1234 5678` terminan iguales. `name` no se escribe a mano: el
servidor lo arma con las dos partes, y de ahí salen los saludos y el
checkout.

Cambiar la contraseña cierra la sesión en los demás dispositivos. La fila
guarda `password_changed_at` y un token emitido antes de esa marca se
rechaza; al navegador que hizo el cambio se le entrega uno nuevo en la misma
respuesta, para que no se cierre la sesión donde se acaba de cambiar.

| Ruta | Qué hace |
| --- | --- |
| `GET /api/auth/me` | Quién es la sesión actual |
| `PATCH /api/auth/me` | Guarda la tarjeta de la cuenta |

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

Google cobra por petición, no por sesión ni por tecla: 10 000 gratis al mes
y después unos 2.83 USD por cada 1 000. Lo que de verdad baja la cuenta es
que el campo espera 300 ms sin teclear antes de consultar, así que una
dirección completa son dos o tres peticiones y no una por letra. Además la
ruta exige sesión iniciada (el checkout ya la pide), no busca con menos de 3
caracteres y corta a las 40 búsquedas por minuto por cuenta.

Las peticiones de una misma dirección comparten un `sessionToken`, pero hoy
eso no cambia el cobro: una sesión se cobra como una sola búsqueda únicamente
si termina en una llamada a Place Details, y aquí no hace falta porque solo
se usa el texto de la sugerencia. Sin esa llamada Google cobra «como si no
hubiera token». Añadirla saldría más caro —Place Details se cobra aparte y
las sesiones solo convienen pasadas 12 peticiones, que con el retardo nunca
se alcanzan—, así que el token se queda por si algún día se necesitan las
coordenadas o la dirección desglosada.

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
  cart.ts, format.ts
store/
  useStore.ts         # store Zustand: estado de pantalla, nada persistido
  StoreHydration.tsx  # pide sesión, bolsa y pedidos al montar
```

## Importante: límites de demostración

Las cuentas, la bolsa y los pedidos viven en PostgreSQL: las contraseñas se
guardan como hash scrypt, la sesión va en una cookie firmada y el panel de
administración exige rol `admin`, comprobado en el servidor y no solo en
pantalla. Lo que todavía falta para una tienda de verdad:

- El pago en línea es un flujo de demostración; no cobra nada.
- Nadie avisa al negocio cuando entra un pedido: hay que mirar el panel.
- No queda registro de quién cambió el estado de cada pedido.
- Las cuentas de prueba (`admin@emmori.test`, `guest@emmori.test`) se crean
  solas al arrancar, con la contraseña que les dé el entorno. Siguen siendo
  cuentas de demostración: quítalas antes de abrir de verdad.

## Antes de publicar como tienda real

1. Avisar al negocio en cuanto entra un pedido, desde el servidor, para que no
   dependa de que el cliente haga nada.
2. Integrar una pasarela de pago disponible en México (por ejemplo, Mercado
   Pago o Stripe), con credenciales de prueba y luego producción.
3. Validar pagos mediante notificaciones/webhooks en servidor.
4. Llevar inventario y avisar cuando algo se agota.
5. Registrar quién cambia el estado de cada pedido.
6. Redactar políticas de entrega, privacidad, cambios y cancelaciones.
7. Un dominio propio y cuentas de prueba retiradas.
