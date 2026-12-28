import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    bio: { type: String, maxlength: 200, default: '' },
    country: { type: String, trim: true, maxlength: 60, default: '' },
    avatarUrl: { type: String, default: '' },
    socialLinks: {
      type: [
        {
          label: { type: String, trim: true, maxlength: 40, default: '' },
          url: { type: String, trim: true, required: true },
          _id: false,
        },
      ],
      default: [],
    },
    // No schema default so legacy users created before email verification (missing field) stay accessible.
    // Registration explicitly sets isVerified: false.
    isVerified: { type: Boolean },
    otpHash: { type: String, select: false },
    otpExpires: { type: Date, select: false },
    otpAttempts: { type: Number, default: 0, select: false },
    otpLastSentAt: { type: Date, select: false },
    otpResendCount: { type: Number, default: 0, select: false },
    otpResendWindowStart: { type: Date, select: false },
  },
  { timestamps: true }
);

userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

userSchema.methods.matchPassword = async function (enteredPassword) {
  return bcrypt.compare(enteredPassword, this.password);
};

userSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.password;
    delete ret.otpHash;
    delete ret.otpExpires;
    delete ret.otpAttempts;
    delete ret.otpLastSentAt;
    delete ret.otpResendCount;
    delete ret.otpResendWindowStart;
    return ret;
  },
});

const User = mongoose.model('User', userSchema);

export default User;
