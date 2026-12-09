import Booking from '../models/Booking.js';
import Seat from '../models/Seat.js';
import { simulatePayment } from '../services/paymentService.js';
export function makePaymentController(io) {
  return async (req, res) => {
    try {
      const { seatId, concertId, outcome = 'success', idempotencyKey } = req.body;
      if (!idempotencyKey) return res.status(400).json({ error: 'idempotencyKey is required' });
      const existing = await Booking.findOne({ idempotencyKey });
      if (existing) {
        return res.json({ booking: existing, idempotent: true });
      }
      const payment = simulatePayment(outcome);
      if (!payment.ok) return res.status(402).json({ error: payment.message });
      const now = new Date();
      const seat = await Seat.findOneAndUpdate(
        {
          _id: seatId,
          concertId,
          status: 'HELD',
          heldBy: req.user.id,
          holdExpiresAt: { $gt: now },
        },
        { $set: { status: 'BOOKED', holdExpiresAt: null } },
        { new: true },
      );
      if (!seat) return res.status(409).json({ error: 'Hold is missing or expired' });
      let booking;
      try {
        booking = await Booking.create({
          userId: req.user.id,
          concertId,
          seatId,
          amount: seat.price,
          bookingStatus: 'CONFIRMED',
          paymentStatus: 'PAID',
          paymentReference: payment.reference,
          idempotencyKey,
        });
      } catch (e) {
        await Seat.updateOne(
          { _id: seatId, status: 'BOOKED', heldBy: req.user.id },
          { $set: { status: 'HELD', holdExpiresAt: new Date(Date.now() + 60000) } },
        );
        throw e;
      }
      io.emit('seat:updated', seat);
      res.status(201).json({ booking, seat });
    } catch (e) {
      res.status(400).json({ error: e.message });
    }
  };
}
