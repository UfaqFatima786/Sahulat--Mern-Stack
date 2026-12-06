import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true, maxlength: 20 },
    imageUrl: { type: String, maxlength: 2048 },
    password: { type: String, required: true, minlength: 6, select: false },
    role: { type: String, enum: ['customer', 'provider', 'admin'], default: 'customer' },
    walletBalance: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});
userSchema.methods.matchPassword = function (plain) {
  return bcrypt.compare(plain, this.password);
};
userSchema.methods.toPublic = function () {
  return { id: this._id, name: this.name, email: this.email, phone: this.phone, imageUrl: this.imageUrl, role: this.role, walletBalance: this.walletBalance };
};
export default mongoose.model('User', userSchema);
