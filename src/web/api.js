import { Router } from 'express';
import { catalog, getItem } from '../catalog.js';
import { createOrder, getOrder, updateOrder } from '../store.js';
import { createCryptoPayment, getCryptoPaymentStatus, PAID_STATUSES } from '../services/cryptoPayApi.js';
import { createBtcDirectPayment, checkBtcPayment, isBtcDirectConfigured } from '../services/btcPay.js';
import { getCryptoMethod, isCryptoAvailable, CRYPTO_METHODS } from '../pricing.js';
import { requireTelegramAuth } from './middleware/telegramAuth.js';

export function createApiRouter(bot) {
  const router = Router();

  router.get('/catalog', (req, res) => {
    const items = catalog.map((item) => ({
      id: item.id,
      name: item.name,
      description: item.description,
      priceStars: item.priceStars,
      priceEUR: item.priceEUR,
      cryptoAvailable: isCryptoAvailable(item),
      cryptoMethod: getCryptoMethod(item),
    }));
    res.json({ items });
  });

  router.post('/invoice-link', requireTelegramAuth, async (req, res) => {
    const item = getItem(req.body?.itemId);
    if (!item) return res.status(404).json({ error: 'item_not_found' });

    const userId = req.telegramUser.id;
    const orderId = createOrder({ userId, chatId: userId, itemId: item.id, method: 'stars' });

    try {
      const link = await bot.telegram.createInvoiceLink({
        title: item.name,
        description: item.description,
        payload: `${orderId}:${item.id}`,
        provider_token: '', // vide pour Stars (XTR), meme valeur que starsPayment.js
        currency: 'XTR',
        prices: [{ label: item.name, amount: item.priceStars }],
      });
      res.json({ link });
    } catch (err) {
      console.error('Erreur creation invoice link', err);
      res.status(502).json({ error: 'invoice_link_failed' });
    }
  });

  router.post('/crypto-payment', requireTelegramAuth, async (req, res) => {
    const { itemId, asset } = req.body || {};
    const item = getItem(itemId);
    if (!item) return res.status(404).json({ error: 'item_not_found' });
    if (getCryptoMethod(item) !== CRYPTO_METHODS.NOWPAYMENTS) {
      return res.status(400).json({ error: 'wrong_method', message: 'Utilise /api/btc-payment pour cet article.' });
    }

    const userId = req.telegramUser.id;
    const orderId = createOrder({ userId, chatId: userId, itemId, method: 'crypto' });

    let payment;
    try {
      payment = await createCryptoPayment({
        priceEUR: item.priceEUR,
        asset,
        orderId,
        description: item.name,
      });
    } catch (err) {
      if (err.message.includes('AMOUNT_MINIMAL_ERROR')) {
        return res.status(400).json({ error: 'below_minimum', message: 'Montant trop bas pour un paiement crypto.' });
      }
      console.error('Erreur creation paiement crypto (webapp)', err);
      return res.status(502).json({ error: 'crypto_unavailable' });
    }

    updateOrder(orderId, { cryptoPaymentId: payment.payment_id });
    res.json({
      orderId,
      pay_address: payment.pay_address,
      pay_amount: payment.pay_amount,
      pay_currency: payment.pay_currency,
    });
  });

  router.post('/crypto-status', requireTelegramAuth, async (req, res) => {
    const orderId = req.body?.orderId;
    const order = getOrder(orderId);
    if (!order) return res.status(404).json({ error: 'order_not_found' });
    if (order.userId !== req.telegramUser.id) return res.status(403).json({ error: 'forbidden' });

    try {
      const payment = await getCryptoPaymentStatus(order.cryptoPaymentId);
      const status = PAID_STATUSES.has(payment.payment_status) ? 'paid' : 'pending';
      if (status === 'paid') updateOrder(orderId, { status: 'paid' });
      res.json({ status });
    } catch (err) {
      console.error('Erreur verification paiement crypto (webapp)', err);
      res.status(502).json({ error: 'status_check_failed' });
    }
  });

  router.post('/btc-payment', requireTelegramAuth, async (req, res) => {
    const item = getItem(req.body?.itemId);
    if (!item) return res.status(404).json({ error: 'item_not_found' });
    if (getCryptoMethod(item) !== CRYPTO_METHODS.BTC_DIRECT) {
      return res.status(400).json({ error: 'wrong_method', message: 'Utilise /api/crypto-payment pour cet article.' });
    }
    if (!isBtcDirectConfigured()) {
      return res.status(503).json({ error: 'btc_not_configured' });
    }

    const userId = req.telegramUser.id;
    const orderId = createOrder({ userId, chatId: userId, itemId: item.id, method: 'btc-direct' });

    let payment;
    try {
      payment = await createBtcDirectPayment(item);
    } catch (err) {
      console.error('Erreur creation paiement BTC (webapp)', err);
      return res.status(502).json({ error: 'btc_unavailable' });
    }

    updateOrder(orderId, { btcAddress: payment.address, expectedSats: payment.expectedSats });
    res.json({
      orderId,
      address: payment.address,
      expectedBtc: (payment.expectedSats / 1e8).toFixed(8),
    });
  });

  router.post('/btc-status', requireTelegramAuth, async (req, res) => {
    const orderId = req.body?.orderId;
    const order = getOrder(orderId);
    if (!order) return res.status(404).json({ error: 'order_not_found' });
    if (order.userId !== req.telegramUser.id) return res.status(403).json({ error: 'forbidden' });

    try {
      const result = await checkBtcPayment(order);
      if (result.status === 'paid') updateOrder(orderId, { status: 'paid' });
      res.json({ status: result.status });
    } catch (err) {
      console.error('Erreur verification paiement BTC (webapp)', err);
      res.status(502).json({ error: 'status_check_failed' });
    }
  });

  return router;
}
