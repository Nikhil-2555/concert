import mongoose from 'mongoose';
const concertSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    venue: { type: String, required: true },
    date: { type: Date, required: true },
    totalSeats: { type: Number, required: true },
  },
  { timestamps: true },
);
export default mongoose.model('Concert', concertSchema);
