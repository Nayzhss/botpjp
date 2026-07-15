import { config } from './config.js';

// Seuil NOWPayments (paiement minimum reseau ~18-19 EUR, verifie via /min-amount).
// >= ce seuil -> NOWPayments (multi-actifs). < ce seuil -> paiement BTC direct (adresse partagee).
export const NOWPAYMENTS_MIN_EUR = 18;

export const CRYPTO_METHODS = {
  NOWPAYMENTS: 'nowpayments',
  BTC_DIRECT: 'btc-direct',
};

// Point unique de decision : quel backend crypto pour cet article. Ne pas dupliquer ce seuil ailleurs.
export function getCryptoMethod(item) {
  return item.priceEUR >= NOWPAYMENTS_MIN_EUR ? CRYPTO_METHODS.NOWPAYMENTS : CRYPTO_METHODS.BTC_DIRECT;
}

// Est-ce que le paiement crypto est effectivement propose pour cet article, compte tenu
// de la config actuelle (NOWPAYMENTS_API_KEY est toujours presente ; BTC_ADDRESS est optionnelle,
// si absente le bouton crypto disparait uniquement pour les articles sous le seuil).
export function isCryptoAvailable(item) {
  const method = getCryptoMethod(item);
  if (method === CRYPTO_METHODS.NOWPAYMENTS) return true;
  return Boolean(config.BTC_ADDRESS);
}
