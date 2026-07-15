import { Markup } from 'telegraf';
import { catalog } from '../catalog.js';
import { config } from '../config.js';

function showCatalog(ctx) {
  const keyboard = catalog.map((item) => [
    Markup.button.callback(item.name, `item:${item.id}`),
  ]);
  return ctx.reply('Voici les services disponibles :', Markup.inlineKeyboard(keyboard));
}

export function registerStartHandlers(bot) {
  bot.start(async (ctx) => {
    if (config.WEBAPP_URL) {
      return ctx.reply(
        'Bienvenue !',
        Markup.inlineKeyboard([[Markup.button.webApp('Ouvrir le catalogue', config.WEBAPP_URL)]])
      );
    }
    return showCatalog(ctx);
  });
  bot.command('catalog', (ctx) => showCatalog(ctx));
}
