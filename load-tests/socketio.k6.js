import ws from 'k6/ws';
import { check } from 'k6';

const WS_URL =
  (__ENV.BASE_URL || 'http://localhost:5001').replace(/^http/, 'ws') +
  '/socket.io/?EIO=4&transport=websocket';

export const options = {
  stages: [
    { duration: '20s', target: 100 },
    { duration: '30s', target: 250 },
    { duration: '45s', target: Number(__ENV.TARGET_VUS || 500) },
    { duration: '20s', target: 0 },
  ],
  thresholds: {
    checks: ['rate>0.99'],
  },
};

export default function () {
  const token = __ENV.TEST_AUTH_TOKEN || '';
  const res = ws.connect(WS_URL, {}, (socket) => {
    socket.on('open', () => {
      // Engine.IO Socket.IO connect packet with JWT auth payload
      socket.send(`40${JSON.stringify({ token })}`);
    });
    socket.on('message', (msg) => {
      if (msg.startsWith('2')) {
        socket.send('3'); // Engine.IO pong heartbeat
      }
    });
    socket.setTimeout(() => socket.close(), 15000);
  });

  check(res, {
    'websocket upgrade 101': (r) => r && r.status === 101,
  });
}

