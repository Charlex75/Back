import { randomInt } from 'crypto';
import bcrypt from 'bcryptjs';

import User from '../models/User.js';
import Company from '../models/Company.js';
import { AppError } from '../utils/AppError.js';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/jwt.utils.js';
import { notificationService } from '../services/notification.service.js';

// ── Helpers internos ───────────────────────────────────────────────────────

/** Genera un código numérico de 6 dígitos como string */
const generateVerificationCode = () =>
  randomInt(100000, 1000000).toString();

/** Devuelve access + refresh tokens y persiste el refreshToken en el usuario */
const issueTokens = async (user) => {
  const accessToken  = signAccessToken(user);
  const refreshToken = signRefreshToken(user);

  user.refreshToken = refreshToken;
  await user.save();

  return { accessToken, refreshToken };
};

// ── 1. Registro ────────────────────────────────────────────────────────────
// POST /api/user/register
export const register = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const existing = await User.findOne({ email, deleted: false });
    if (existing && existing.status === 'verified') {
      return next(AppError.conflict('Ya existe una cuenta verificada con ese email'));
    }

    // Si existe pero pendiente, lo reutilizamos (reenvío de código)
    let user = existing;

    if (!user) {
      const hashed = await bcrypt.hash(password, 10);
      const verificationCode = generateVerificationCode();

      user = await User.create({
        email,
        password: hashed,
        verificationCode,
        verificationAttempts: 3,
        role: 'admin',
        status: 'pending',
      });
    } else {
      // Actualiza contraseña y regenera código si el usuario vuelve a registrarse
      user.password = await bcrypt.hash(password, 10);
      user.verificationCode = generateVerificationCode();
      user.verificationAttempts = 3;
      await user.save();
    }

    const { accessToken, refreshToken } = await issueTokens(user);

    notificationService.emit('user:registered', {
      email: user.email,
      verificationCode: user.verificationCode,
    });

    return res.status(201).json({
      user: { email: user.email, status: user.status, role: user.role },
      accessToken,
      refreshToken,
    });
  } catch (error) {
    next(error);
  }
};

// ── 2. Validación de email ─────────────────────────────────────────────────
// PUT /api/user/validation  (requiere authenticate)
export const validateEmail = async (req, res, next) => {
  try {
    const { code } = req.body;

    if (req.user.status === 'verified') {
      return next(AppError.badRequest('El email ya está verificado'));
    }

    // Necesitamos los campos select:false
    const user = await User
      .findById(req.user._id)
      .select('+verificationCode +verificationAttempts');

    if (!user) return next(AppError.notFound('Usuario'));

    if (user.verificationAttempts <= 0) {
      return next(AppError.tooManyRequests('Se han agotado los intentos de verificación'));
    }

    if (user.verificationCode !== code) {
      user.verificationAttempts -= 1;
      await user.save();

      if (user.verificationAttempts <= 0) {
        return next(AppError.tooManyRequests('Código incorrecto. Se han agotado los intentos'));
      }

      return next(
        AppError.badRequest(
          `Código incorrecto. Intentos restantes: ${user.verificationAttempts}`,
          'INVALID_CODE'
        )
      );
    }

    user.status = 'verified';
    user.verificationCode = undefined;
    await user.save();

    notificationService.emit('user:verified', { email: user.email });

    return res.json({ ok: true, message: 'Email verificado correctamente' });
  } catch (error) {
    next(error);
  }
};

// ── 3. Login ──────────────────────────────────────────────────────────────
// POST /api/user/login
export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    // select: false en password → hay que pedirlo explícitamente
    const user = await User
      .findOne({ email, deleted: false })
      .select('+password');

    if (!user) {
      return next(AppError.unauthorized('Credenciales incorrectas'));
    }

    const passwordMatch = await bcrypt.compare(password, user.password);
    if (!passwordMatch) {
      return next(AppError.unauthorized('Credenciales incorrectas'));
    }

    const { accessToken, refreshToken } = await issueTokens(user);

    return res.json({
      user: {
        _id:      user._id,
        email:    user.email,
        status:   user.status,
        role:     user.role,
        fullName: user.fullName,
      },
      accessToken,
      refreshToken,
    });
  } catch (error) {
    next(error);
  }
};

// ── 4. Onboarding — datos personales ──────────────────────────────────────
// PUT /api/user/register  (requiere authenticate)
export const updatePersonalData = async (req, res, next) => {
  try {
    const { name, lastName, nif, address } = req.body;

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { name, lastName, nif, ...(address && { address }) },
      { new: true, runValidators: true }
    ).populate('company');

    if (!user) return next(AppError.notFound('Usuario'));

    return res.json({ user });
  } catch (error) {
    next(error);
  }
};

// ── 5. Onboarding — compañía ──────────────────────────────────────────────
// PATCH /api/user/company  (requiere authenticate)
export const updateCompany = async (req, res, next) => {
  try {
    const { isFreelance, name, cif, address } = req.body;

    // Recargamos el usuario para tener nif/name/address actualizados
    const user = await User.findById(req.user._id);
    if (!user) return next(AppError.notFound('Usuario'));

    let company;

    if (isFreelance) {
      // Freelance: los datos de la compañía son los datos personales del usuario
      if (!user.nif) {
        return next(
          AppError.badRequest(
            'Completa tus datos personales (NIF requerido) antes de crear la compañía',
            'ONBOARDING_INCOMPLETE'
          )
        );
      }

      company = await Company.create({
        owner:      user._id,
        name:       `${user.name ?? ''} ${user.lastName ?? ''}`.trim() || user.email,
        cif:        user.nif,
        address:    user.address ?? address,
        isFreelance: true,
      });

      // El autónomo sigue siendo admin
    } else {
      // Empresa regular: buscar por CIF
      const existing = await Company.findOne({ cif: cif.toUpperCase(), deleted: false });

      if (!existing) {
        // CIF nuevo → crear compañía, usuario es owner y admin
        company = await Company.create({
          owner:   user._id,
          name,
          cif:     cif.toUpperCase(),
          address: address ?? {},
        });
      } else {
        // CIF existente → unirse como guest
        company = existing;
        user.role = 'guest';
      }
    }

    user.company = company._id;
    await user.save();

    const populated = await User.findById(user._id).populate('company');

    return res.json({ user: populated });
  } catch (error) {
    next(error);
  }
};

// ── 6. Obtener usuario autenticado ─────────────────────────────────────────
// GET /api/user  (requiere authenticate)
export const getUser = async (req, res, next) => {
  try {
    const user = await User
      .findById(req.user._id)
      .populate('company');

    if (!user) return next(AppError.notFound('Usuario'));

    return res.json({ user });
  } catch (error) {
    next(error);
  }
};

// ── 7. Logo de compañía ────────────────────────────────────────────────────
// PATCH /api/user/logo  (requiere authenticate + multer)
export const uploadCompanyLogo = async (req, res, next) => {
  try {
    if (!req.file) {
      return next(AppError.badRequest('No se ha enviado ninguna imagen', 'NO_FILE'));
    }

    if (!req.user.company) {
      return next(
        AppError.badRequest('El usuario no tiene compañía asignada', 'NO_COMPANY')
      );
    }

    const logoUrl = `/uploads/${req.file.filename}`;

    const company = await Company.findByIdAndUpdate(
      req.user.company,
      { logo: logoUrl },
      { new: true }
    );

    if (!company) return next(AppError.notFound('Compañía'));

    return res.json({ company });
  } catch (error) {
    next(error);
  }
};

// ── 8. Refresh token ───────────────────────────────────────────────────────
// POST /api/user/refresh  (público — recibe refreshToken en body)
export const refreshToken = async (req, res, next) => {
  try {
    const { refreshToken: token } = req.body;

    const payload = verifyRefreshToken(token);
    if (!payload) {
      return next(AppError.unauthorized('Refresh token inválido o expirado'));
    }

    // Cargamos el refreshToken almacenado (select: false)
    const user = await User
      .findById(payload._id)
      .select('+refreshToken');

    if (!user || user.deleted) {
      return next(AppError.unauthorized('Usuario no encontrado'));
    }

    // Comparamos token recibido con el guardado (prevención de reutilización)
    if (user.refreshToken !== token) {
      return next(AppError.unauthorized('Refresh token no válido'));
    }

    // Rotación: emitimos nuevos tokens
    const { accessToken, refreshToken: newRefreshToken } = await issueTokens(user);

    return res.json({ accessToken, refreshToken: newRefreshToken });
  } catch (error) {
    next(error);
  }
};

// ── 9. Logout ──────────────────────────────────────────────────────────────
// POST /api/user/logout  (requiere authenticate)
export const logout = async (req, res, next) => {
  try {
    await User.findByIdAndUpdate(req.user._id, { refreshToken: null });
    return res.json({ ok: true, message: 'Sesión cerrada correctamente' });
  } catch (error) {
    next(error);
  }
};

// ── 10. Eliminar usuario ───────────────────────────────────────────────────
// DELETE /api/user?soft=true  (requiere authenticate)
export const deleteUser = async (req, res, next) => {
  try {
    const soft = req.query.soft === 'true';
    const user = await User.findById(req.user._id);

    if (!user) return next(AppError.notFound('Usuario'));

    if (soft) {
      user.deleted = true;
      user.refreshToken = null;
      await user.save();
    } else {
      await User.findByIdAndDelete(req.user._id);
    }

    notificationService.emit('user:deleted', { email: user.email, soft });

    return res.json({
      ok: true,
      message: soft ? 'Usuario desactivado (soft delete)' : 'Usuario eliminado permanentemente',
    });
  } catch (error) {
    next(error);
  }
};

// ── 11. Cambiar contraseña ─────────────────────────────────────────────────
// PUT /api/user/password  (requiere authenticate)
export const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    // Cargamos password (select: false)
    const user = await User.findById(req.user._id).select('+password');
    if (!user) return next(AppError.notFound('Usuario'));

    const match = await bcrypt.compare(currentPassword, user.password);
    if (!match) {
      return next(AppError.unauthorized('La contraseña actual es incorrecta', 'WRONG_PASSWORD'));
    }

    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();

    return res.json({ ok: true, message: 'Contraseña actualizada correctamente' });
  } catch (error) {
    next(error);
  }
};

// ── 12. Invitar compañero ──────────────────────────────────────────────────
// POST /api/user/invite  (requiere authenticate + role admin)
export const inviteUser = async (req, res, next) => {
  try {
    const { email, name, lastName, password } = req.body;

    if (!req.user.company) {
      return next(
        AppError.badRequest('Debes tener una compañía asignada para invitar usuarios', 'NO_COMPANY')
      );
    }

    const existing = await User.findOne({ email, deleted: false });
    if (existing && existing.status === 'verified') {
      return next(AppError.conflict('Ya existe una cuenta verificada con ese email'));
    }

    const hashed = await bcrypt.hash(password, 10);
    const verificationCode = generateVerificationCode();

    const invited = await User.create({
      email,
      name,
      lastName,
      password: hashed,
      verificationCode,
      verificationAttempts: 3,
      role:    'guest',
      status:  'pending',
      company: req.user.company,
    });

    const { accessToken, refreshToken: invitedRefresh } = await issueTokens(invited);

    notificationService.emit('user:invited', {
      email:     invited.email,
      invitedBy: req.user.email,
    });

    return res.status(201).json({
      user: {
        _id:      invited._id,
        email:    invited.email,
        role:     invited.role,
        status:   invited.status,
        company:  invited.company,
        fullName: invited.fullName,
      },
      accessToken,
      refreshToken: invitedRefresh,
    });
  } catch (error) {
    next(error);
  }
};
