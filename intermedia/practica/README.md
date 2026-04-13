# BildyApp API

Backend REST para la gestión de usuarios de BildyApp, una aplicación de gestión de albaranes. Implementa registro, autenticación, onboarding y administración de cuentas.

## Tecnologías

| Categoría | Tecnología |
|-----------|-----------|
| Runtime | Node.js 22+ con ESM (`"type": "module"`) |
| Framework | Express 5 |
| Base de datos | MongoDB Atlas + Mongoose 8 |
| Validación | Zod 3 |
| Autenticación | JWT (access + refresh token) + bcryptjs |
| Subida de archivos | Multer 2 |
| Seguridad | Helmet · express-rate-limit · express-mongo-sanitize |
| Eventos | Node.js EventEmitter |
| Arquitectura | MVC (models / controllers / routes / middleware) |

## Instalación

```bash
# 1. Entra en la carpeta del proyecto
cd Back/webII_public/entrega

# 2. Instala dependencias
npm install

# 3. Crea el fichero de variables de entorno y rellena los valores
cp .env.example .env

# 4. Arranca en modo desarrollo (hot reload)
npm run dev

# O en producción
npm start
```

## Variables de entorno

Copia `.env.example` a `.env` y rellena cada valor:

| Variable | Descripción | Ejemplo |
|----------|-------------|---------|
| `PORT` | Puerto del servidor | `3000` |
| `NODE_ENV` | Entorno (`development` / `production`) | `development` |
| `DB_URI` | URI de conexión a MongoDB Atlas | `mongodb+srv://user:pass@cluster0.xxxxxxx.mongodb.net/bildyapp_dev?retryWrites=true&w=majority&appName=Cluster0` |
| `JWT_SECRET` | Secreto para firmar access tokens | hex de 64 chars — `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `JWT_EXPIRES_IN` | Duración del access token | `15m` |
| `JWT_REFRESH_SECRET` | Secreto para firmar refresh tokens (distinto al anterior) | igual que `JWT_SECRET`, valor diferente |
| `JWT_REFRESH_EXPIRES_IN` | Duración del refresh token | `7d` |

> **Nunca subas el fichero `.env` al repositorio.** Está en `.gitignore`.

## Endpoints

Todos los endpoints tienen el prefijo `/api/user`.

| Método | Ruta | Auth | Rol | Descripción |
|--------|------|------|-----|-------------|
| `POST` | `/register` | — | — | Registro de cuenta nueva |
| `PUT` | `/validation` | JWT | — | Verificar email con código de 6 dígitos |
| `POST` | `/login` | — | — | Login, devuelve access + refresh token |
| `PUT` | `/register` | JWT | — | Onboarding: guardar nombre, apellidos y NIF |
| `PATCH` | `/company` | JWT | — | Onboarding: crear o unirse a una compañía |
| `PATCH` | `/logo` | JWT | — | Subir logo de la compañía (multipart/form-data) |
| `GET` | `/` | JWT | — | Obtener perfil completo (con company populada) |
| `POST` | `/refresh` | — | — | Renovar access token con refresh token |
| `POST` | `/logout` | JWT | — | Cerrar sesión (invalida refresh token) |
| `DELETE` | `/` | JWT | — | Eliminar cuenta (`?soft=true` para soft delete) |
| `PUT` | `/password` | JWT | — | Cambiar contraseña |
| `POST` | `/invite` | JWT | admin | Invitar un nuevo usuario a la compañía |

## Flujo de uso

```
1. POST /register          → obtienes accessToken + refreshToken
2. PUT  /validation        → verificas tu email con el código (consúltalo en MongoDB)
3. POST /login             → (opcional) nuevo par de tokens
4. PUT  /register          → guardas nombre, apellidos y NIF
5. PATCH /company          → creas o te unes a una compañía
6. PATCH /logo             → (opcional) subes el logo de la compañía
7. GET  /                  → consultas tu perfil completo con la compañía populada
```

### Lógica de compañía (`PATCH /company`)

- **`isFreelance: true`** → se crea una Company con el NIF del usuario como CIF. Requiere haber completado el onboarding personal antes.
- **`isFreelance: false` + CIF nuevo** → se crea una Company nueva. El usuario queda como `owner` con rol `admin`.
- **`isFreelance: false` + CIF existente** → el usuario se une a la Company existente con rol `guest`.

### Tokens

- El **access token** dura 15 minutos. Envíalo en la cabecera:
  ```
  Authorization: Bearer <accessToken>
  ```
- El **refresh token** dura 7 días. Úsalo en `POST /refresh` para obtener un nuevo access token sin volver a hacer login. Cada uso rota el refresh token.

## Estructura del proyecto

```
entrega/
├── src/
│   ├── config/
│   │   ├── db.js           # Conexión Mongoose
│   │   └── index.js        # Configuración centralizada
│   ├── controllers/
│   │   └── user.controller.js
│   ├── middleware/
│   │   ├── auth.middleware.js    # Verificación JWT
│   │   ├── error.middleware.js   # Middleware centralizado de errores
│   │   ├── role.middleware.js    # Autorización por roles
│   │   ├── upload.middleware.js  # Configuración Multer
│   │   └── validate.middleware.js
│   ├── models/
│   │   ├── Company.js
│   │   └── User.js
│   ├── routes/
│   │   └── user.routes.js
│   ├── services/
│   │   └── notification.service.js  # EventEmitter
│   ├── utils/
│   │   ├── AppError.js
│   │   └── jwt.utils.js
│   ├── validators/
│   │   └── user.validator.js    # Schemas Zod
│   ├── app.js
│   └── index.js
├── uploads/           # Logos subidos (ignorado por git)
├── api.http           # Ejemplos de peticiones (REST Client)
├── .env.example
├── .gitignore
└── package.json
```

## Seguridad implementada

- **Helmet** — cabeceras HTTP seguras
- **express-rate-limit** — máximo 100 peticiones por IP cada 15 minutos
- **express-mongo-sanitize** — prevención de inyección NoSQL
- **bcryptjs** — contraseñas cifradas con 10 rounds de salt
- **JWT con secretos separados** para access y refresh token
- **Rotación de refresh token** — cada uso invalida el anterior
- **Soft delete** — los usuarios eliminados "en blando" no pueden autenticarse
