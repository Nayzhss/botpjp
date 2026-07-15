import { Markup } from 'telegraf';
import { getItem } from '../catalog.js';
import { isCryptoAvailable } from '../pricing.js';
import { sendStarsInvoice } from './starsPayment.js';
import { chooseCryptoAsset } from './cryptoPayment.js';

export function registerCatalogActions(bot) {
  bot.action(/^item:(.+)$/, async (ctx) => {
    const item = getItem(ctx.match[1]);
    await ctx.answerCbQuery();
    if (!item) return ctx.reply('Service introuvable.');

    const cryptoAvailable = isCryptoAvailable(item);
    const buttons = [[Markup.button.callback('Payer en Stars ⭐', `pay:stars:${item.id}`)]];
    let priceLine = `Prix : ${item.priceStars} ⭐`;
    if (cryptoAvailable) {
      buttons.push([Markup.button.callback('Payer en Crypto', `pay:crypto:${item.id}`)]);
      priceLine += ` ou ${item.priceEUR}€ en crypto`;
    }

    await ctx.reply(`${item.name}\n${item.description}\n\n${priceLine}`, Markup.inlineKeyboard(buttons));
  });

  bot.action(/^pay:stars:(.+)$/, (ctx) => sendStarsInvoice(ctx, ctx.match[1]));
  bot.action(/^pay:crypto:(.+)$/, (ctx) => chooseCryptoAsset(ctx, ctx.match[1]));
}
