import Booking from '../models/Booking.js';
export async function get(req, res) {
  const b = await Booking.findById(req.params.id).populate('seatId concertId');
  if (!b) return res.status(404).json({ error: 'Booking not found' });
  res.json(b);
}
export async function byUser(req, res) {
  if (req.user.id !== req.params.userId) return res.status(403).json({ error: 'Forbidden' });
  res.json(
    await Booking.find({ userId: req.user.id })
      .populate('seatId concertId')
      .sort({ createdAt: -1 }),
  );
}
