import mongoose from 'mongoose';
const bookingSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    concertId: { type: mongoose.Schema.Types.ObjectId, ref: 'Concert', required: true },
    seatId: { type: mongoose.Schema.Types.ObjectId, ref: 'Seat', required: true },
    amount: { type: Number, required: true },
    bookingStatus: { type: String, enum: ['PENDING', 'CONFIRMED', 'EXPIRED'], default: 'PENDING' },
    paymentStatus: { type: String, enum: ['PENDING', 'PAID', 'FAILED'], default: 'PENDING' },
    paymentReference: { type: String, unique: true, sparse: true },
    idempotencyKey: { type: String, required: true, unique: true },
  },
  { timestamps: true },
);
bookingSchema.index({ seatId: 1, bookingStatus: 1 });
export default mongoose.model('Booking', bookingSchema);
