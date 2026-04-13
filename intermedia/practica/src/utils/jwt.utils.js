import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';

/**
 * Genera un access token de corta duración (15 min por defecto).
 */
export const signAccessToken = (user) => {
  return jwt.sign(
    { _id: user._id, role: user.role },
    config.jwt.secret,
    { expiresIn: config.jwt.expiresIn }
  );
};

/**
 * Genera un refresh token de larga duración (7 días por defecto).
 */
export const signRefreshToken = (user) => {
  return jwt.sign(
    { _id: user._id },
    config.jwt.refreshSecret,
    { expiresIn: config.jwt.refreshExpiresIn }
  );
};

/**
 * Verifica un access token. Devuelve el payload o null si es inválido/expirado.
 */
export const verifyAccessToken = (token) => {
  try {
    return jwt.verify(token, config.jwt.secret);
  } catch {
    return null;
  }
};

/**
 * Verifica un refresh token. Devuelve el payload o null si es inválido/expirado.
 */
export const verifyRefreshToken = (token) => {
  try {
    return jwt.verify(token, config.jwt.refreshSecret);
  } catch {
    return null;
  }
};
