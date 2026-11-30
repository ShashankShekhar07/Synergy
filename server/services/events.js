// In-memory Server-Sent Events hub. Works for a single server instance; with several
// instances, publish through a shared broker (e.g. Redis pub/sub) instead.
const clients = new Set();
const HEARTBEAT_MS = 25000;

export function eventsHandler(req, res) {
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders();
  res.write('retry: 5000\n\n');

  const heartbeat = setInterval(() => res.write(': ping\n\n'), HEARTBEAT_MS);
  clients.add(res);

  req.on('close', () => {
    clearInterval(heartbeat);
    clients.delete(res);
  });
}

// Payloads only say what changed; clients refetch through authenticated APIs.
export function publish(topic, data = {}) {
  const message = `event: ${topic}\ndata: ${JSON.stringify({ ...data, at: Date.now() })}\n\n`;
  for (const client of clients) client.write(message);
}
