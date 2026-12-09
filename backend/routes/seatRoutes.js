import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import { makeSeatController } from '../controllers/seatController.js';
export default (io) => {
  const c = makeSeatController(io);
  const r = Router();
  r.post('/:id/hold', auth, c.hold);
  r.post('/:id/release', auth, c.release);
  return r;
};
