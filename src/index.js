import { Telegraf } from 'telegraf';
import { config } from './config.js';
import { registerStartHandlers } from './handlers/start.js';
import { registerCatalogActions } from './handlers/catalogActions.js';
import { registerStarsPayment } from './handlers/starsPayment.js';
import { registerCryptoPayment } from './handlers/cryptoPayment.js';
import { createWebApp } from './web/server.js';

const bot = new Telegraf(config.BOT_TOKEN);

registerStartHandlers(bot);
registerCatalogActions(bot);
registerStarsPayment(bot);
registerCryptoPayment(bot);

bot.catch((err, ctx) => {
  console.error(`Erreur sur ${ctx.updateType}`, err);
});

bot.launch();
console.log('Bot demarre (long polling)...');

const webApp = createWebApp(bot);
const server = webApp.listen(config.WEBAPP_PORT, () => {
  console.log(`Mini App servie sur http://localhost:${config.WEBAPP_PORT} (pointer ngrok dessus)`);
});

process.once('SIGINT', () => {
  bot.stop('SIGINT');
  server.close();
});
process.once('SIGTERM', () => {
  bot.stop('SIGTERM');
  server.close();
});
