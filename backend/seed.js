import 'dotenv/config';
import { connectDb } from './config/db.js';
import Concert from './models/Concert.js';
import Seat from './models/Seat.js';
await connectDb();
const concert = await Concert.findOneAndUpdate(
  { name: 'Live Music Concert' },
  {
    name: 'Live Music Concert',
    venue: 'Ahmedabad Arena',
    date: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30),
    totalSeats: 50,
  },
  { upsert: true, new: true, setDefaultsOnInsert: true },
);
const seats = [];
for (let i = 1; i <= 50; i++) {
  const category = i <= 10 ? 'VIP' : i <= 25 ? 'Premium' : 'Regular';
  seats.push({
    concertId: concert._id,
    seatNumber: `${String.fromCharCode(65 + Math.floor((i - 1) / 10))}${((i - 1) % 10) + 1}`,
    category,
    price: category === 'VIP' ? 2500 : category === 'Premium' ? 1500 : 800,
  });
}
for (const s of seats)
  await Seat.updateOne(
    { concertId: s.concertId, seatNumber: s.seatNumber },
    { $setOnInsert: s },
    { upsert: true },
  );
console.log(`Seeded ${concert.name} with 50 seats`);
process.exit();
