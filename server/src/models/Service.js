import mongoose from 'mongoose';
import { CATEGORIES } from '../config/constants.js';
const serviceSchema = new mongoose.Schema({
  name: { type: String, required: true },
  category: { type: String, enum: CATEGORIES, required: true },
  description: String,
  imageUrl: { type: String, maxlength: 2048 },
  price: { type: Number, required: true, min: 1 },
  active: { type: Boolean, default: true },
});
export default mongoose.model('Service', serviceSchema);
