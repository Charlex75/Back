import { AppError } from '../utils/AppError.js';

/**
 * Recibe uno o varios roles permitidos y devuelve un middleware.
 * Debe usarse siempre después de `authenticate`.
 *
 * Ejemplo: router.post('/invite', authenticate, authorize('admin'), inviteUser)
 */
export const authorize = (...roles) => (req, res, next) => {
  if (!req.user) {
    return next(AppError.unauthorized('No autenticado'));
  }

  if (!roles.includes(req.user.role)) {
    return next(
      AppError.forbidden(`Se requiere rol: ${roles.join(' o ')}`)
    );
  }

  next();
};
