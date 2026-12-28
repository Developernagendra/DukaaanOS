import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:5001';
const SHOP_ID = __ENV.TEST_SHOP_ID || '';
const TOKEN = __ENV.TEST_AUTH_TOKEN || '';
const PRODUCT_ID = __ENV.TEST_PRODUCT_ID || '';

export const options = {
  vus: Number(__ENV.TARGET_VUS || 10),
  duration: __ENV.DURATION || '30s',
  thresholds: {
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.01'],
  },
};

export default function () {
  const headers = {
    Authorization: `Bearer ${TOKEN}`,
    'x-shop-id': SHOP_ID,
    'Content-Type': 'application/json',
  };

  // Non-destructive POS lookup
  const search = http.get(`${BASE_URL}/api/v1/pos/products?limit=20`, { headers });
  check(search, { 'pos search 200': (r) => r.status === 200 });

  // Optional synthetic POS write test (staging DB ONLY)
  if (__ENV.ENABLE_WRITES === 'true' && PRODUCT_ID) {
    const idemp = `k6-${__VU}-${__ITER}-${Date.now()}`;
    const checkout = http.post(
      `${BASE_URL}/api/v1/sales`,
      JSON.stringify({
        items: [{ productId: PRODUCT_ID, quantity: 1 }],
        paymentMethod: 'CASH',
        paidAmount: 100,
        idempotencyKey: idemp,
      }),
      { headers: { ...headers, 'x-idempotency-key': idemp } }
    );
    check(checkout, { 'pos checkout 200/201/400': (r) => [200, 201, 400].includes(r.status) });
  }

  sleep(1);
}
