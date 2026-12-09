import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import { makePaymentController } from '../controllers/paymentController.js';
export default (io) => {
  const r = Router();
  r.post('/simulate', auth, makePaymentController(io));
  return r;
};
