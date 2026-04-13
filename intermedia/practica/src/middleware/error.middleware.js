import mongoose from 'mongoose';
import { AppError } from '../utils/AppError.js';

export const notFound = (req, res, next) => {
  next(AppError.notFound(`Ruta ${req.method} ${req.originalUrl}`));
};

/** Four-argument signature is required for Express to register this as an error handler. */
export const errorHandler = (err, req, res, next) => {
  console.error('❌ Error:', err.message);

  // Error operacional (instancia de AppError)
  if (err.isOperational) {
    return res.status(err.statusCode).json(err.toJSON());
  }

  // Validación de Mongoose
  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return res.status(400).json({
      error: true,
      message: 'Error de validación',
      code: 'VALIDATION_ERROR',
      details,
    });
  }

  // Cast error (ObjectId inválido)
  if (err instanceof mongoose.Error.CastError) {
    return res.status(400).json({
      error: true,
      message: `Valor inválido para '${err.path}': ${err.value}`,
      code: 'CAST_ERROR',
    });
  }

  // Clave duplicada (unique constraint de Mongoose/MongoDB)
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0];
    return res.status(409).json({
      error: true,
      message: `Ya existe un registro con ese '${field}'`,
      code: 'DUPLICATE_KEY',
    });
  }

  // ZodError (si llega sin pasar por el middleware validate)
  if (err.name === 'ZodError') {
    const details = err.errors.map((e) => ({
      field: e.path.join('.'),
      message: e.message,
    }));
    return res.status(400).json({
      error: true,
      message: 'Error de validación',
      code: 'VALIDATION_ERROR',
      details,
    });
  }

  // Error de Multer
  if (err.name === 'MulterError') {
    return res.status(400).json({
      error: true,
      message: err.message,
      code: 'UPLOAD_ERROR',
    });
  }

  // Error desconocido
  const isProd = process.env.NODE_ENV === 'production';
  res.status(500).json({
    error: true,
    message: isProd ? 'Error interno del servidor' : err.message,
    code: 'INTERNAL_ERROR',
    ...(!isProd && { stack: err.stack }),
  });
};
