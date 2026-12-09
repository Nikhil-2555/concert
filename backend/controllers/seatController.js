import Seat from '../models/Seat.js';
import { holdSeat } from '../services/seatService.js';
export function makeSeatController(io) {
  return {
    hold: async (req, res) => {
      try {
        const seat = await Seat.findById(req.params.id);
        if (!seat) return res.status(404).json({ error: 'Seat not found' });
        const held = await holdSeat(seat._id, req.body.concertId, req.user.id);
        if (!held) return res.status(409).json({ error: 'This seat is no longer available' });
        io.emit('seat:updated', held);
        res.json({ seat: held, expiresAt: held.holdExpiresAt });
      } catch (e) {
        res.status(400).json({ error: e.message });
      }
    },
    release: async (req, res) => {
      const seat = await Seat.findOneAndUpdate(
        { _id: req.params.id, status: 'HELD', heldBy: req.user.id },
        { $set: { status: 'AVAILABLE', heldBy: null, holdExpiresAt: null } },
        { new: true },
      );
      if (!seat) return res.status(409).json({ error: 'No active hold for this user' });
      io.emit('seat:updated', seat);
      res.json({ seat });
    },
  };
}
