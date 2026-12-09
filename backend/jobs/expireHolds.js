import { releaseExpiredHolds } from '../services/seatService.js';
export function startExpiryWorker(io) {
  return setInterval(async () => {
    const result = await releaseExpiredHolds();
    if (result.modifiedCount) io.emit('seats:refreshed');
  }, 15000);
}
