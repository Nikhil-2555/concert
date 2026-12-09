import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import * as c from '../controllers/bookingController.js';
const r = Router();
r.get('/:id', auth, c.get);
r.get('/user/:userId', auth, c.byUser);
export default r;
