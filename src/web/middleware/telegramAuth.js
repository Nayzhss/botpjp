import { validateInitData } from '../../services/telegramAuth.js';
import { config } from '../../config.js';

export function requireTelegramAuth(req, res, next) {
  const initData = req.header('X-Telegram-Init-Data');
  const result = validateInitData(initData, config.BOT_TOKEN);
  if (!result) {
    return res.status(401).json({ error: 'invalid_init_data' });
  }
  req.telegramUser = result.user;
  next();
}
