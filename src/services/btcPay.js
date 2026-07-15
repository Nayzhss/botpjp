import { config } from '../config.js';
import { listOrders } from '../store.js';

const COINGECKO_URL = 'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=eur';
const ESPLORA_BASE = 'https://blockstream.info/api';
const SATS_PER_BTC = 100_000_000;
const NUDGE_MAX_SATS = 50; // decalage 1..50 sats : negligeable economiquement, distingue des commandes concurrentes
const MAX_COLLISION_RETRIES = 20;
const CLOCK_SKEW_TOLERANCE_MS = 5 * 60 * 1000; // marge pour block_time vs createdAt

export const BTC_QUOTE_EXPIRY_MINUTES = 20;
const BTC_QUOTE_EXPIRY_MS = BTC_QUOTE_EXPIRY_MINUTES * 60 * 1000;

export function isBtcDirectConfigured() {
  return Boolean(config.BTC_ADDRESS);
}

function isOrderExpired(order) {
  return Date.now() - order.createdAt > BTC_QUOTE_EXPIRY_MS;
}

async function getBtcEurRate() {
  const res = await fetch(COINGECKO_URL);
  if (!res.ok) throw new Error(`CoinGecko API error: ${res.status}`);
  const data = await res.json();
  const rate = data?.bitcoin?.eur;
  if (!rate) throw new Error('CoinGecko: reponse inattendue (pas de taux BTC/EUR)');
  return rate; // EUR pour 1 BTC
}

function eurToSats(priceEUR, btcEurRate) {
  return Math.round((priceEUR / btcEurRate) * SATS_PER_BTC);
}

// Choisit un montant (sats) qui ne collisionne avec aucune commande BTC direct actuellement
// pending et non expiree (adresse partagee pour toutes les commandes -> l'unicite du montant
// sert d'identifiant de commande).
function reserveExpectedSats(baseSats) {
  const pendingSats = new Set(
    listOrders()
      .filter(
        (o) =>
          o.method === 'btc-direct' &&
          o.status === 'pending' &&
          typeof o.expectedSats === 'number' &&
          !isOrderExpired(o)
      )
      .map((o) => o.expectedSats)
  );

  for (let i = 0; i < MAX_COLLISION_RETRIES; i++) {
    const nudge = 1 + Math.floor(Math.random() * NUDGE_MAX_SATS);
    const candidate = baseSats + nudge;
    if (!pendingSats.has(candidate)) return candidate;
  }
  throw new Error('BTC_AMOUNT_COLLISION: trop de commandes BTC en attente pour reserver un montant unique');
}

export async function createBtcDirectPayment(item) {
  if (!isBtcDirectConfigured()) throw new Error('BTC_NOT_CONFIGURED');
  const btcEurRate = await getBtcEurRate();
  const baseSats = eurToSats(item.priceEUR, btcEurRate);
  const expectedSats = reserveExpectedSats(baseSats);
  return { address: config.BTC_ADDRESS, expectedSats, btcEurRate };
}

// Retourne { status: 'paid' | 'pending_confirmation' | 'expired' | 'not_found' }
export async function checkBtcPayment(order) {
  const res = await fetch(`${ESPLORA_BASE}/address/${order.btcAddress}/txs`);
  if (!res.ok) throw new Error(`Esplora API error: ${res.status}`);
  const txs = await res.json();

  let sawUnconfirmed = false;

  for (const tx of txs) {
    const match = tx.vout?.find(
      (out) => out.scriptpubkey_address === order.btcAddress && out.value === order.expectedSats
    );
    if (!match) continue;

    if (tx.status?.confirmed) {
      const blockTimeMs = (tx.status.block_time || 0) * 1000;
      if (blockTimeMs >= order.createdAt - CLOCK_SKEW_TOLERANCE_MS) {
        return { status: 'paid' };
      }
    } else {
      sawUnconfirmed = true;
    }
  }

  if (sawUnconfirmed) return { status: 'pending_confirmation' };
  if (isOrderExpired(order)) return { status: 'expired' };
  return { status: 'not_found' };
}
