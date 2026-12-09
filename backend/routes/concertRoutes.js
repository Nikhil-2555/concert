import { Router } from 'express';
import * as c from '../controllers/concertController.js';
const r = Router();
r.get('/', c.list);
r.get('/:id', c.get);
r.get('/:id/seats', c.seats);
export default r;
