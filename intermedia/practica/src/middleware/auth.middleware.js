import { verifyAccessToken } from '../utils/jwt.utils.js';
import { AppError } from '../utils/AppError.js';
import User from '../models/User.js';

/**
 * Middleware que protege rutas.
 * Extrae el Bearer token, lo verifica y adjunta el usuario a req.user.
 */
export const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers['authorization'];

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(AppError.unauthorized('Token no proporcionado'));
    }

    const token = authHeader.split(' ')[1];
    const payload = verifyAccessToken(token);

    if (!payload) {
      return next(AppError.unauthorized('Token inválido o expirado'));
    }

    const user = await User.findById(payload._id).select('-password');

    if (!user || user.deleted) {
      return next(AppError.unauthorized('Usuario no encontrado'));
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
};
