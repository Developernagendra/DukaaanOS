import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:5001';
const IDENTIFIER = __ENV.TEST_USER_IDENTIFIER || '';
const PASSWORD = __ENV.TEST_USER_PASSWORD || '';

export const options = {
  stages: [
    { duration: '20s', target: Number(__ENV.TARGET_VUS || 50) },
    { duration: '40s', target: Number(__ENV.TARGET_VUS || 50) },
    { duration: '15s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.01'],
  },
};

export default function () {
  const loginRes = http.post(
    `${BASE_URL}/api/v1/auth/login`,
    JSON.stringify({ identifier: IDENTIFIER, password: PASSWORD }),
    { headers: { 'Content-Type': 'application/json' } }
  );

  check(loginRes, {
    'login status is 200': (r) => r.status === 200,
  });

  if (loginRes.status === 200) {
    const token = loginRes.json('data.token');
    const meRes = http.get(`${BASE_URL}/api/v1/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    check(meRes, { 'me status is 200': (r) => r.status === 200 });
  }
  sleep(1);
}
