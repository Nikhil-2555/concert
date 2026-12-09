export function simulatePayment(outcome) {
  return outcome === 'success'
    ? { ok: true, reference: `SIM-${Date.now()}-${Math.random().toString(36).slice(2, 7)}` }
    : { ok: false, message: 'Simulated payment was declined' };
}
