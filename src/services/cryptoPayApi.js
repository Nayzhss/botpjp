import { config } from '../config.js';

// Statuts NOWPayments consideres comme payes (voir docs "payment_status")
export const PAID_STATUSES = new Set(['confirmed', 'finished']);

async function callNowPayments(path, params, httpMethod = 'GET') {
  const url = new URL(`${config.NOWPAYMENTS_API_BASE}${path}`);
  const options = {
    method: httpMethod,
    headers: { 'x-api-key': config.NOWPAYMENTS_API_KEY },
  };

  if (httpMethod === 'GET') {
    for (const [key, value] of Object.entries(params || {})) {
      url.searchParams.set(key, value);
    }
  } else {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(params);
  }

  const res = await fetch(url, options);
  const data = await res.json();
  if (!res.ok) {
    throw new Error(`NOWPayments API error: ${JSON.stringify(data)}`);
  }
  return data;
}

// asset: code NOWPayments, ex 'btc', 'eth', 'usdttrc20', 'ton'
export function createCryptoPayment({ priceEUR, asset, orderId, description }) {
  return callNowPayments(
    '/payment',
    {
      price_amount: priceEUR,
      price_currency: 'eur',
      pay_currency: asset,
      order_id: orderId,
      order_description: description,
    },
    'POST'
  );
}

export function getCryptoPaymentStatus(paymentId) {
  return callNowPayments(`/payment/${paymentId}`);
}
