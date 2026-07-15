import 'dotenv/config';

function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing ${name} in .env — copy .env.example to .env and fill it in`);
  }
  return value;
}

export const config = {
  BOT_TOKEN: required('BOT_TOKEN'),
  NOWPAYMENTS_API_KEY: required('NOWPAYMENTS_API_KEY'),
  NOWPAYMENTS_API_BASE: process.env.NOWPAYMENTS_API_BASE || 'https://api.nowpayments.io/v1',
  WEBAPP_URL: process.env.WEBAPP_URL || null,
  // Railway (et la plupart des hebergeurs) imposent leur propre port via PORT.
  WEBAPP_PORT: Number(process.env.PORT || process.env.WEBAPP_PORT) || 3000,
  BTC_ADDRESS: process.env.BTC_ADDRESS || null, // adresse publique de reception uniquement, jamais de cle privee
};
