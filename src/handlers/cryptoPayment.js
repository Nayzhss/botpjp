import { Markup } from 'telegraf';
import { getItem } from '../catalog.js';
import { createOrder, getOrder, updateOrder } from '../store.js';
import { createCryptoPayment, getCryptoPaymentStatus, PAID_STATUSES } from '../services/cryptoPayApi.js';
import {
  createBtcDirectPayment,
  checkBtcPayment,
  isBtcDirectConfigured,
  BTC_QUOTE_EXPIRY_MINUTES,
} from '../services/btcPay.js';
import { getCryptoMethod, isCryptoAvailable, CRYPTO_METHODS } from '../pricing.js';

const ASSETS = [
  { code: 'usdttrc20', label: 'USDT (TRC20)' },
  { code: 'ton', label: 'TON' },
  { code: 'btc', label: 'BTC' },
  { code: 'eth', label: 'ETH' },
];

export async function chooseCryptoAsset(ctx, itemId) {
  await ctx.answerCbQuery();
  const item = getItem(itemId);
  if (!item) return ctx.reply('Service introuvable.');

  if (!isCryptoAvailable(item)) {
    return ctx.reply('Le paiement crypto est indisponible pour cet article pour le moment. Utilise Stars.');
  }

  if (getCryptoMethod(item) === CRYPTO_METHODS.BTC_DIRECT) {
    return startBtcDirectFlow(ctx, item);
  }

  const keyboard = ASSETS.map((asset) => [
    Markup.button.callback(asset.label, `crypto-asset:${asset.code}:${itemId}`),
  ]);
  await ctx.reply('Choisis la crypto avec laquelle tu veux payer :', Markup.inlineKeyboard(keyboard));
}

async function startBtcDirectFlow(ctx, item) {
  const orderId = createOrder({
    userId: ctx.from.id,
    chatId: ctx.chat.id,
    itemId: item.id,
    method: 'btc-direct',
  });

  let payment;
  try {
    payment = await createBtcDirectPayment(item);
  } catch (err) {
    console.error('Erreur creation paiement BTC direct', err);
    return ctx.reply('Le paiement BTC est momentanement indisponible, reessaie plus tard.');
  }

  updateOrder(orderId, { btcAddress: payment.address, expectedSats: payment.expectedSats });

  const btcAmount = (payment.expectedSats / 1e8).toFixed(8);
  await ctx.reply(
    `Envoie exactement ${btcAmount} BTC a cette adresse :\n` +
      `${payment.address}\n\n` +
      `Ce montant est valable ${BTC_QUOTE_EXPIRY_MINUTES} minutes (le cours BTC/EUR peut bouger ensuite). ` +
      `La confirmation sur la blockchain peut prendre 10 a 60+ minutes apres l'envoi.\n\n` +
      `Une fois le paiement effectue, appuie sur "J'ai paye".`,
    Markup.inlineKeyboard([[Markup.button.callback("J'ai paye", `check:${orderId}`)]])
  );
}

export function registerCryptoPayment(bot) {
  bot.action(/^crypto-asset:([^:]+):(.+)$/, async (ctx) => {
    const [, assetCode, itemId] = ctx.match;
    const item = getItem(itemId);
    await ctx.answerCbQuery();
    if (!item) return ctx.reply('Service introuvable.');

    const orderId = createOrder({
      userId: ctx.from.id,
      chatId: ctx.chat.id,
      itemId,
      method: 'crypto',
    });

    let payment;
    try {
      payment = await createCryptoPayment({
        priceEUR: item.priceEUR,
        asset: assetCode,
        orderId,
        description: item.name,
      });
    } catch (err) {
      if (err.message.includes('AMOUNT_MINIMAL_ERROR')) {
        return ctx.reply(
          'Ce montant est trop bas pour un paiement crypto via ce prestataire. Utilise plutot le paiement en Stars pour cet article.'
        );
      }
      console.error('Erreur creation paiement crypto', err);
      return ctx.reply('Le paiement crypto est momentanement indisponible, reessaie plus tard.');
    }

    updateOrder(orderId, { cryptoPaymentId: payment.payment_id });

    await ctx.reply(
      `Envoie exactement ${payment.pay_amount} ${payment.pay_currency.toUpperCase()} a cette adresse :\n` +
        `${payment.pay_address}\n\n` +
        `Une fois le paiement effectue, appuie sur "J'ai paye".`,
      Markup.inlineKeyboard([[Markup.button.callback("J'ai paye", `check:${orderId}`)]])
    );
  });

  bot.action(/^check:(.+)$/, async (ctx) => {
    const orderId = ctx.match[1];
    const order = getOrder(orderId);
    await ctx.answerCbQuery('Verification...');
    if (!order) return ctx.reply('Commande introuvable.');

    if (order.method === 'btc-direct') {
      return handleBtcCheck(ctx, orderId, order);
    }

    let payment;
    try {
      payment = await getCryptoPaymentStatus(order.cryptoPaymentId);
    } catch (err) {
      console.error('Erreur verification paiement crypto', err);
      return ctx.reply('Impossible de verifier le paiement pour le moment, reessaie dans un instant.');
    }

    if (PAID_STATUSES.has(payment.payment_status)) {
      updateOrder(orderId, { status: 'paid' });
      await ctx.reply(
        'Paiement confirme ! Ta commande a bien ete enregistree, on te livre le document sous peu.'
      );
    } else {
      await ctx.reply('Pas encore paye (ou en attente de confirmation). Reessaie dans quelques instants.');
    }
  });
}

async function handleBtcCheck(ctx, orderId, order) {
  let result;
  try {
    result = await checkBtcPayment(order);
  } catch (err) {
    console.error('Erreur verification paiement BTC', err);
    return ctx.reply('Impossible de verifier le paiement pour le moment, reessaie dans un instant.');
  }

  if (result.status === 'paid') {
    updateOrder(orderId, { status: 'paid' });
    return ctx.reply(
      'Paiement confirme ! Ta commande a bien ete enregistree, on te livre le document sous peu.'
    );
  }
  if (result.status === 'pending_confirmation') {
    return ctx.reply(
      'Paiement vu sur le reseau mais pas encore confirme. Patiente 10 a 60+ minutes puis reessaie.'
    );
  }
  if (result.status === 'expired') {
    return ctx.reply(
      'Cette commande a expire (le cours a pu changer). Relance le paiement en crypto pour generer un nouveau montant a jour.'
    );
  }
  return ctx.reply("Aucun paiement recu pour l'instant. Verifie l'adresse et le montant, puis reessaie.");
}
