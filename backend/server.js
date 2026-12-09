import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import http from 'http';
import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { connectDb } from './config/db.js';
import User from './models/User.js';
import concertRoutes from './routes/concertRoutes.js';
import seatRoutes from './routes/seatRoutes.js';
import bookingRoutes from './routes/bookingRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import { startExpiryWorker } from './jobs/expireHolds.js';
const app = express(),
  server = http.createServer(app),
  io = new Server(server, { cors: { origin: process.env.CLIENT_URL || '*' } });
app.use(cors());
app.use(express.json());
app.get('/health', (q, r) => r.json({ ok: true }));
app.post('/api/auth/demo', async (q, r) => {
  const email = q.body.email || 'demo@example.com';
  let u = await User.findOne({ email });
  if (!u)
    u = await User.create({
      name: 'Demo User',
      email,
      password: await bcrypt.hash('demo-password', 10),
    });
  r.json({
    user: { id: u.id, name: u.name, email: u.email },
    token: jwt.sign({ id: u.id }, process.env.JWT_SECRET || 'dev-secret', { expiresIn: '8h' }),
  });
});
app.use('/api/concerts', concertRoutes);
app.use('/api/seats', seatRoutes(io));
app.use('/api/bookings', bookingRoutes);
app.use('/api/payments', paymentRoutes(io));
app.use((e, q, r, n) => r.status(500).json({ error: e.message || 'Server error' }));
await connectDb();
startExpiryWorker(io);
server.listen(process.env.PORT || 5000, () => console.log('API listening on 5000'));
