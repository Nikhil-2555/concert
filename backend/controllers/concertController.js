import Concert from '../models/Concert.js';
import Seat from '../models/Seat.js';
import { releaseExpiredHolds } from '../services/seatService.js';
export async function list(req, res) {
  res.json(await Concert.find().sort({ date: 1 }));
}
export async function get(req, res) {
  const c = await Concert.findById(req.params.id);
  if (!c) return res.status(404).json({ error: 'Concert not found' });
  res.json(c);
}
export async function seats(req, res) {
  await releaseExpiredHolds();
  res.json(await Seat.find({ concertId: req.params.id }).sort({ seatNumber: 1 }));
}
