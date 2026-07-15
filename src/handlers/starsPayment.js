import { getItem } from '../catalog.js';
import { createOrder, updateOrder } from '../store.js';

export async function sendStarsInvoice(ctx, itemId) {
  const item = getItem(itemId);
  await ctx.answerCbQuery();
  if (!item) return ctx.reply('Service introuvable.');

  const orderId = createOrder({
    userId: ctx.from.id,
    chatId: ctx.chat.id,
    itemId,
    method: 'stars',
  });

  await ctx.replyWithInvoice({
    title: item.name,
    description: item.description,
    payload: `${orderId}:${itemId}`,
    provider_token: '', // doit etre vide pour les paiements en Stars (XTR)
    currency: 'XTR',
    prices: [{ label: item.name, amount: item.priceStars }],
  });
}

export function registerStarsPayment(bot) {
  bot.on('pre_checkout_query', async (ctx) => {
    // Pas de verification de stock pour ce MVP : on accepte toujours,
    // dans la fenetre de 10 secondes imposee par Telegram.
    await ctx.answerPreCheckoutQuery(true);
  });

  bot.on('message', async (ctx, next) => {
    const payment = ctx.message?.successful_payment;
    if (!payment) return next();

    const [orderId] = payment.invoice_payload.split(':');
    updateOrder(orderId, { status: 'paid' });

    await ctx.reply(
      'Paiement recu ! Ta commande a bien ete enregistree, on te livre le document sous peu.'
    );
  });
}
