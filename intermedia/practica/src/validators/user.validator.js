import { z } from 'zod';

// ── Helpers reutilizables ──────────────────────────────────────────────────

// z.preprocess garantiza que trim+lowercase se aplican ANTES de la validación .email()
const emailField = z.preprocess(
  (v) => (typeof v === 'string' ? v.toLowerCase().trim() : v),
  z.string({ required_error: 'El email es obligatorio' }).email('Formato de email inválido')
);

const passwordField = z
  .string({ required_error: 'La contraseña es obligatoria' })
  .min(8, 'La contraseña debe tener al menos 8 caracteres');

const trimString = z.string().trim();
const optionalTrimString = z.string().trim().optional();

const addressSchema = z
  .object({
    street:   optionalTrimString,
    number:   optionalTrimString,
    postal:   optionalTrimString,
    city:     optionalTrimString,
    province: optionalTrimString,
  })
  .optional();

// ── 1. Registro ───────────────────────────────────────────────────────────
// POST /api/user/register
export const registerSchema = z.object({
  email:    emailField,
  password: passwordField,
});

// ── 2. Validación de email ─────────────────────────────────────────────────
// PUT /api/user/validation
export const validationCodeSchema = z.object({
  code: z
    .string({ required_error: 'El código es obligatorio' })
    .length(6, 'El código debe tener exactamente 6 dígitos')
    .regex(/^\d{6}$/, 'El código debe contener solo dígitos'),
});

// ── 3. Login ──────────────────────────────────────────────────────────────
// POST /api/user/login
export const loginSchema = z.object({
  email:    emailField,
  password: z
    .string({ required_error: 'La contraseña es obligatoria' })
    .min(1, 'La contraseña no puede estar vacía'),
});

// ── 4. Onboarding — datos personales ──────────────────────────────────────
// PUT /api/user/register
export const personalDataSchema = z.object({
  name:     trimString.min(1, 'El nombre es obligatorio'),
  lastName: trimString.min(1, 'Los apellidos son obligatorios'),
  nif:      trimString.min(1, 'El NIF es obligatorio'),
  address:  addressSchema,
});

// ── 5. Onboarding — datos de compañía ─────────────────────────────────────
// PATCH /api/user/company
//
// isFreelance: true  → name/cif/address opcionales (el controlador los rellena con los datos del usuario)
// isFreelance: false → name y cif obligatorios

const freelanceCompanySchema = z.object({
  isFreelance: z.literal(true),
  name:        trimString.optional(),
  cif:         trimString.optional(),
  address:     addressSchema,
});

const regularCompanySchema = z.object({
  isFreelance: z.literal(false).optional().default(false),
  name: z
    .string({ required_error: 'El nombre de la empresa es obligatorio' })
    .trim()
    .min(1, 'El nombre de la empresa es obligatorio'),
  cif: z
    .string({ required_error: 'El CIF es obligatorio' })
    .trim()
    .min(1, 'El CIF es obligatorio'),
  address: addressSchema,
});

export const companySchema = z.discriminatedUnion('isFreelance', [
  freelanceCompanySchema,
  regularCompanySchema,
]);

// ── 6. Cambiar contraseña ─────────────────────────────────────────────────
// PUT /api/user/password
export const passwordSchema = z
  .object({
    currentPassword: z
      .string({ required_error: 'La contraseña actual es obligatoria' })
      .min(1),
    newPassword: passwordField,
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: 'La nueva contraseña debe ser diferente a la actual',
    path: ['newPassword'],
  });

// ── 7. Refresh token ──────────────────────────────────────────────────────
// POST /api/user/refresh
export const refreshTokenSchema = z.object({
  refreshToken: z
    .string({ required_error: 'El refresh token es obligatorio' })
    .min(1),
});

// ── 8. Invitar usuario ────────────────────────────────────────────────────
// POST /api/user/invite
export const inviteSchema = z.object({
  email:    emailField,
  name:     trimString.min(1, 'El nombre es obligatorio'),
  lastName: trimString.min(1, 'Los apellidos son obligatorios'),
  password: passwordField,
});
