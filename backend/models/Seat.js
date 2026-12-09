import mongoose from 'mongoose';
const seatSchema = new mongoose.Schema(
  {
    concertId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Concert',
      required: true,
      index: true,
    },
    seatNumber: { type: String, required: true },
    category: { type: String, enum: ['VIP', 'Premium', 'Regular'], required: true },
    price: { type: Number, required: true },
    status: {
      type: String,
      enum: ['AVAILABLE', 'HELD', 'BOOKED'],
      default: 'AVAILABLE',
      index: true,
    },
    heldBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    holdExpiresAt: { type: Date, default: null, index: true },
  },
  { timestamps: true },
);
seatSchema.index({ concertId: 1, seatNumber: 1 }, { unique: true });
export default mongoose.model('Seat', seatSchema);
