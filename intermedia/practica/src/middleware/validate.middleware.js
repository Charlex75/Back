import { AppError } from '../utils/AppError.js';

/**
 * Recibe un esquema Zod y devuelve un middleware que valida req.body.
 * Si la validación falla, pasa un AppError al siguiente handler.
 * Si tiene éxito, sustituye req.body por el valor parseado (con transforms aplicados).
 */
export const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);

  if (!result.success) {
    const details = result.error.errors.map((e) => ({
      field: e.path.join('.'),
      message: e.message,
    }));
    return next(AppError.validation('Error de validación en el cuerpo de la petición', details));
  }

  req.body = result.data;
  next();
};
