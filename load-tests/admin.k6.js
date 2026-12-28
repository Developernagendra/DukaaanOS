import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:5001';
const FOUNDER_TOKEN = __ENV.TEST_FOUNDER_TOKEN || '';

export const options = {
  vus: Number(__ENV.TARGET_VUS || 20),
  duration: __ENV.DURATION || '1m',
  thresholds: {
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.01'],
  },
};

export default function () {
  const headers = { Authorization: `Bearer ${FOUNDER_TOKEN}` };
  const overview = http.get(`${BASE_URL}/api/v1/founder/dashboard/overview`, { headers });
  check(overview, { 'founder overview 200': (r) => r.status === 200 });

  const mod = http.get(`${BASE_URL}/api/v1/founder/moderation/overview`, { headers });
  check(mod, { 'moderation overview 200': (r) => r.status === 200 });

  const featured = http.get(`${BASE_URL}/api/v1/founder/featured-shops?page=1&limit=15`, { headers });
  check(featured, { 'featured admin 200': (r) => r.status === 200 });

  sleep(1);
}
