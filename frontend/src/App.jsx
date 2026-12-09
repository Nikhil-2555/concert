import React, { useCallback, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { api, auth } from './services/api';

const VIEW = {
  HOME: 'home',
  SEATS: 'seats',
  CHECKOUT: 'checkout',
  CONFIRMED: 'confirmed',
  HISTORY: 'history',
};
const formatMoney = (value) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value);
const errorMessage = (error, fallback) => error.response?.data?.error || fallback;

function Timer({ until, onExpire }) {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((new Date(until) - Date.now()) / 1000));
      setSeconds(remaining);
      if (remaining === 0) onExpire?.();
    };
    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [until, onExpire]);

  return (
    <span>
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
    </span>
  );
}

function Navigation({ onHome, onSeats, onHistory }) {
  return (
    <header>
      <button className="brand" onClick={onHome} aria-label="TicketFlow home">
        TICKET<span>FLOW</span>
      </button>
      <nav className="nav-actions" aria-label="Main navigation">
        <button className="ghost" onClick={onHome}>
          Home
        </button>
        <button className="ghost" onClick={onSeats}>
          Book tickets
        </button>
        <button className="ghost" onClick={onHistory}>
          My bookings
        </button>
      </nav>
    </header>
  );
}

function BookingHistory({ user, onHome, onBook }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    api
      .get(`/bookings/user/${user.id}`)
      .then(({ data }) => setItems(data))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, [user]);

  return (
    <section>
      <button className="back" onClick={onHome}>
        ← Back to home
      </button>
      <p className="eyebrow">YOUR TICKETS</p>
      <h2>My bookings</h2>
      {loading && <p className="helper">Loading your bookings…</p>}
      {!loading && !items.length && (
        <div className="empty-state">
          <p>No confirmed bookings yet.</p>
          <button className="primary" onClick={onBook}>
            Book tickets
          </button>
        </div>
      )}
      {items.map((booking) => (
        <div className="booking" key={booking._id}>
          <b>{booking.concertId?.name}</b>
          <span>
            {booking.seatId?.seatNumber} · {formatMoney(booking.amount)}
          </span>
          <em>
            {booking.bookingStatus} · {booking.paymentStatus}
          </em>
        </div>
      ))}
    </section>
  );
}

export default function App() {
  const [concert, setConcert] = useState();
  const [seats, setSeats] = useState([]);
  const [user, setUser] = useState();
  const [chosenSeat, setChosenSeat] = useState();
  const [view, setView] = useState(VIEW.HOME);
  const [notice, setNotice] = useState('');
  const [booking, setBooking] = useState();
  const [busy, setBusy] = useState(false);

  const loadSeats = useCallback(async (concertId) => {
    if (!concertId) return;
    const { data } = await api.get(`/concerts/${concertId}/seats`);
    setSeats(data);
  }, []);

  useEffect(() => {
    const initialise = async () => {
      try {
        const demoUser = await auth();
        const { data: concerts } = await api.get('/concerts');
        setUser(demoUser);
        setConcert(concerts[0]);
        await loadSeats(concerts[0]?._id);
      } catch {
        setNotice('Unable to load the concert. Start MongoDB, seed the backend, then refresh.');
      }
    };
    initialise();
  }, [loadSeats]);

  useEffect(() => {
    const socketUrl = import.meta.env.VITE_SOCKET_URL || api.defaults.baseURL.replace(/\/api$/, '');
    const socket = io(socketUrl);
    const refresh = () => loadSeats(concert?._id).catch(() => {});
    socket.on('seat:updated', refresh);
    socket.on('seats:refreshed', refresh);
    return () => socket.disconnect();
  }, [concert?._id, loadSeats]);

  const releaseHold = useCallback(async () => {
    if (!chosenSeat?._id || chosenSeat.status !== 'HELD') return;
    try {
      await api.post(`/seats/${chosenSeat._id}/release`);
    } catch {
      /* Holds may already be expired or booked. */
    }
  }, [chosenSeat]);

  const goHome = async () => {
    if (view === VIEW.CHECKOUT) await releaseHold();
    setChosenSeat(undefined);
    setView(VIEW.HOME);
    loadSeats(concert?._id).catch(() => {});
  };

  const goToSeats = async () => {
    if (view === VIEW.CHECKOUT) await releaseHold();
    setChosenSeat(undefined);
    setView(VIEW.SEATS);
    loadSeats(concert?._id).catch(() => {});
  };

  const holdSeat = async (seat) => {
    if (seat.status !== 'AVAILABLE' || !concert) return;
    setBusy(true);
    try {
      const { data } = await api.post(`/seats/${seat._id}/hold`, { concertId: concert._id });
      setChosenSeat(data.seat);
      setView(VIEW.CHECKOUT);
      await loadSeats(concert._id);
    } catch (error) {
      setNotice(errorMessage(error, 'That seat could not be held.'));
      loadSeats(concert._id).catch(() => {});
    } finally {
      setBusy(false);
    }
  };

  const pay = async (outcome) => {
    if (!chosenSeat || !concert || !user) return;
    setBusy(true);
    try {
      const { data } = await api.post('/payments/simulate', {
        seatId: chosenSeat._id,
        concertId: concert._id,
        outcome,
        idempotencyKey: `${chosenSeat._id}-${user.id}`,
      });
      setBooking(data.booking);
      setView(VIEW.CONFIRMED);
      await loadSeats(concert._id);
    } catch (error) {
      setNotice(errorMessage(error, 'Payment failed. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  const expireHold = () => {
    setNotice('Your hold has expired. Please choose another seat.');
    setChosenSeat(undefined);
    setView(VIEW.SEATS);
    loadSeats(concert?._id).catch(() => {});
  };

  if (!concert)
    return (
      <main className="shell">
        <p>Loading concert…</p>
        {notice && <p className="notice">{notice}</p>}
      </main>
    );

  return (
    <main className="shell">
      <Navigation onHome={goHome} onSeats={goToSeats} onHistory={() => setView(VIEW.HISTORY)} />
      {notice && (
        <div className="notice">
          {notice}
          <button onClick={() => setNotice('')} aria-label="Dismiss message">
            ×
          </button>
        </div>
      )}

      {view === VIEW.HOME && (
        <section className="hero">
          <p className="eyebrow">ONE NIGHT ONLY · AHMEDABAD</p>
          <h1>{concert.name}</h1>
          <p className="lead">
            A high-energy evening at {concert.venue}. Choose your spot and lock it for five minutes.
          </p>
          <div className="details">
            <b>{new Date(concert.date).toLocaleDateString('en-IN', { dateStyle: 'full' })}</b>
            <b>{concert.venue}</b>
            <b>{concert.totalSeats} seats</b>
          </div>
          <button className="primary" onClick={goToSeats}>
            Book tickets
          </button>
        </section>
      )}

      {view === VIEW.SEATS && (
        <section>
          <button className="back" onClick={goHome}>
            ← Back to home
          </button>
          <div className="section-head">
            <div>
              <p className="eyebrow">PICK YOUR VIEW</p>
              <h2>Select a seat</h2>
            </div>
            <div className="legend">
              <i className="available" />
              Available
              <i className="held" />
              Held
              <i className="booked" />
              Booked
            </div>
          </div>
          <div className="stage">MAIN STAGE</div>
          <div className="grid">
            {seats.map((seat) => (
              <button
                disabled={seat.status !== 'AVAILABLE' || busy}
                onClick={() => holdSeat(seat)}
                className={`seat ${seat.status.toLowerCase()}`}
                key={seat._id}
              >
                <strong>{seat.seatNumber}</strong>
                <small>{formatMoney(seat.price)}</small>
              </button>
            ))}
          </div>
          <p className="helper">
            VIP ₹2,500 · Premium ₹1,500 · Regular ₹800. Orange/red seats are unavailable.
          </p>
        </section>
      )}

      {view === VIEW.CHECKOUT && chosenSeat && (
        <section className="checkout">
          <button className="back" onClick={goToSeats}>
            ← Choose another seat
          </button>
          <p className="eyebrow">SECURE CHECKOUT</p>
          <h2>Your seat is held</h2>
          <div className="ticket">
            <span>{concert.name}</span>
            <b>{chosenSeat.seatNumber}</b>
            <span>
              {chosenSeat.category} · {formatMoney(chosenSeat.price)}
            </span>
            <div className="timer">
              Complete payment in <Timer until={chosenSeat.holdExpiresAt} onExpire={expireHold} />
            </div>
          </div>
          <button className="primary" disabled={busy} onClick={() => pay('success')}>
            Simulate successful payment · {formatMoney(chosenSeat.price)}
          </button>
          <button className="secondary" disabled={busy} onClick={() => pay('failed')}>
            Simulate failed payment
          </button>
        </section>
      )}

      {view === VIEW.CONFIRMED && booking && (
        <section className="confirmation">
          <p className="check">✓</p>
          <p className="eyebrow">BOOKING CONFIRMED</p>
          <h2>You’re going to the show.</h2>
          <p>
            Your {chosenSeat?.seatNumber} seat at {concert.name} is confirmed.
          </p>
          <div className="ticket">
            <span>Booking ID</span>
            <b>{booking._id}</b>
            <span>{formatMoney(booking.amount)} · Paid</span>
          </div>
          <button className="primary" onClick={() => setView(VIEW.HISTORY)}>
            View my bookings
          </button>
          <button className="back confirmation-home" onClick={goHome}>
            Back to home
          </button>
        </section>
      )}

      {view === VIEW.HISTORY && <BookingHistory user={user} onHome={goHome} onBook={goToSeats} />}
    </main>
  );
}
