import mongoose from 'mongoose';
import { AREAS, CATEGORIES } from '../config/constants.js';

const providerSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    category: { type: String, enum: CATEGORIES, required: true },
    area: { type: String, enum: AREAS, required: true },
    bio: { type: String, maxlength: 500 },
    documents: [{ _id: false, url: String, name: String, mime: String }],
    status: { type: String, enum: ['pending', 'verified', 'rejected'], default: 'pending' },
    rejectionReason: String,
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: Date,
  },
  { timestamps: true }
);
export default mongoose.model('Provider', providerSchema);
