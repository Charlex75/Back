import { Router } from 'express';

import { authenticate } from '../middleware/auth.middleware.js';
import { authorize }    from '../middleware/role.middleware.js';
import { validate }     from '../middleware/validate.middleware.js';
import { uploadLogo }   from '../middleware/upload.middleware.js';

import {
  registerSchema,
  validationCodeSchema,
  loginSchema,
  personalDataSchema,
  companySchema,
  passwordSchema,
  refreshTokenSchema,
  inviteSchema,
} from '../validators/user.validator.js';

import {
  register,
  validateEmail,
  login,
  updatePersonalData,
  updateCompany,
  getUser,
  uploadCompanyLogo,
  refreshToken,
  logout,
  deleteUser,
  changePassword,
  inviteUser,
} from '../controllers/user.controller.js';

const router = Router();

// ── Públicas ───────────────────────────────────────────────────────────────
router.post('/register', validate(registerSchema), register);
router.post('/login',    validate(loginSchema),    login);
router.post('/refresh',  validate(refreshTokenSchema), refreshToken);

// ── Protegidas (JWT) ───────────────────────────────────────────────────────
router.put('/validation', authenticate, validate(validationCodeSchema), validateEmail);
router.put('/register',   authenticate, validate(personalDataSchema),   updatePersonalData);
router.put('/password',   authenticate, validate(passwordSchema),       changePassword);

router.patch('/company', authenticate, validate(companySchema),          updateCompany);
router.patch('/logo',    authenticate, uploadLogo.single('logo'),        uploadCompanyLogo);

router.get('/',    authenticate, getUser);
router.delete('/', authenticate, deleteUser);

// ── Admin only ─────────────────────────────────────────────────────────────
router.post('/invite', authenticate, authorize('admin'), validate(inviteSchema), inviteUser);

// ── Sesión ─────────────────────────────────────────────────────────────────
router.post('/logout', authenticate, logout);

export default router;
