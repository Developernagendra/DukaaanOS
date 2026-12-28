import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:5001';
const SHOP_ID = __ENV.TEST_SHOP_ID || '';
const TOKEN = __ENV.TEST_AUTH_TOKEN || '';

export const options = {
  scenarios: {
    marketplace_and_shopkeeper: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '30s', target: 50 },
        { duration: '45s', target: 100 },
        { duration: '45s', target: 250 },
        { duration: '60s', target: 500 },
        { duration: '60s', target: Number(__ENV.PEAK_VUS || 1000) },
        { duration: '30s', target: 0 },
      ],
    },
  },
  thresholds: {
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.01'],
  },
};

export default function () {
  // Public marketplace read traffic (real endpoints)
  const home = http.get(`${BASE_URL}/api/v1/marketplace/home`);
  check(home, { 'marketplace home 200': (r) => r.status === 200 });

  const featured = http.get(`${BASE_URL}/api/v1/marketplace/featured-shops`);
  check(featured, { 'featured shops 200': (r) => r.status === 200 });

  const products = http.get(`${BASE_URL}/api/v1/marketplace/products?sort=newest&inStockOnly=true&limit=4`);
  check(products, { 'newest products 200': (r) => r.status === 200 });

  // Authenticated shopkeeper read traffic (when staging token & shopId supplied)
  if (TOKEN && SHOP_ID) {
    const headers = { Authorization: `Bearer ${TOKEN}`, 'x-shop-id': SHOP_ID };
    const dash = http.get(`${BASE_URL}/api/v1/reports/dashboard`, { headers });
    check(dash, { 'dashboard 200': (r) => r.status === 200 });

    const shopProds = http.get(`${BASE_URL}/api/v1/products`, { headers });
    check(shopProds, { 'shop products 200': (r) => r.status === 200 });

    const inv = http.get(`${BASE_URL}/api/v1/inventory`, { headers });
    check(inv, { 'inventory 200': (r) => r.status === 200 });

    const orders = http.get(`${BASE_URL}/api/v1/shops/${SHOP_ID}/orders`, { headers });
    check(orders, { 'shop orders 200': (r) => r.status === 200 });
  }

  sleep(1);
}
