import mongoose from 'mongoose';

const addressSchema = new mongoose.Schema(
  {
    street:   { type: String, trim: true },
    number:   { type: String, trim: true },
    postal:   { type: String, trim: true },
    city:     { type: String, trim: true },
    province: { type: String, trim: true },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,       // índice unique
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
      select: false,      // nunca se devuelve por defecto
    },
    name: {
      type: String,
      trim: true,
      default: null,
    },
    lastName: {
      type: String,
      trim: true,
      default: null,
    },
    nif: {
      type: String,
      trim: true,
      uppercase: true,
      default: null,
    },
    role: {
      type: String,
      enum: ['admin', 'guest'],
      default: 'admin',
    },
    status: {
      type: String,
      enum: ['pending', 'verified'],
      default: 'pending',
    },
    verificationCode: {
      type: String,
      select: false,
    },
    verificationAttempts: {
      type: Number,
      default: 3,
      select: false,
    },
    company: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Company',
      default: null,
    },
    address: addressSchema,
    refreshToken: {
      type: String,
      default: null,
      select: false,      // nunca se devuelve por defecto
    },
    deleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON:   { virtuals: true },
    toObject: { virtuals: true },
  }
);

// ── Virtual ────────────────────────────────────────────────────────────────
userSchema.virtual('fullName').get(function () {
  if (this.name && this.lastName) return `${this.name} ${this.lastName}`;
  return this.name || this.lastName || null;
});

// ── Índices ────────────────────────────────────────────────────────────────
userSchema.index({ company: 1 });
userSchema.index({ status: 1 });
userSchema.index({ role: 1 });

export default mongoose.model('User', userSchema);
