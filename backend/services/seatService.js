import Seat from '../models/Seat.js';
export const holdMs = () => Number(process.env.HOLD_MINUTES || 5) * 60 * 1000;
export async function releaseExpiredHolds() {
  const now = new Date();
  return Seat.updateMany(
    { status: 'HELD', holdExpiresAt: { $lte: now } },
    { $set: { status: 'AVAILABLE', heldBy: null, holdExpiresAt: null } },
  );
}
export async function holdSeat(seatId, concertId, userId) {
  const now = new Date(),
    expiry = new Date(now.getTime() + holdMs());
  return Seat.findOneAndUpdate(
    {
      _id: seatId,
      concertId,
      $or: [{ status: 'AVAILABLE' }, { status: 'HELD', holdExpiresAt: { $lte: now } }],
    },
    { $set: { status: 'HELD', heldBy: userId, holdExpiresAt: expiry } },
    { new: true },
  );
}
