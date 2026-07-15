const tg = window.Telegram.WebApp;
tg.ready();
tg.expand();

const ASSETS = [
  { code: 'usdttrc20', label: 'USDT (TRC20)' },
  { code: 'ton', label: 'TON' },
  { code: 'btc', label: 'BTC' },
  { code: 'eth', label: 'ETH' },
];

const appEl = document.getElementById('app');

async function api(path, body) {
  const res = await fetch(`/api${path}`, {
    method: body ? 'POST' : 'GET',
    headers: {
      'Content-Type': 'application/json',
      'X-Telegram-Init-Data': tg.initData,
      'ngrok-skip-browser-warning': 'true', // evite la page d'avertissement ngrok interceptant les appels API
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || data.error || 'Erreur inconnue');
  }
  return data;
}

function renderCatalog(items) {
  appEl.innerHTML = '';
  items.forEach((item) => {
    const card = document.createElement('div');
    card.className = 'card';

    const priceLine = item.cryptoAvailable
      ? `${item.priceStars} ⭐ ou ${item.priceEUR}€ en crypto`
      : `${item.priceStars} ⭐`;

    card.innerHTML = `
      <h2>${item.name}</h2>
      <p>${item.description}</p>
      <div class="price">${priceLine}</div>
      <button data-action="stars">Payer en Stars ⭐</button>
      ${item.cryptoAvailable ? '<button class="secondary" data-action="crypto">Payer en Crypto</button>' : ''}
      <div class="payment-area"></div>
    `;

    card.querySelector('[data-action="stars"]').addEventListener('click', () => payWithStars(item));
    const cryptoBtn = card.querySelector('[data-action="crypto"]');
    if (cryptoBtn) {
      cryptoBtn.addEventListener('click', () => {
        if (item.cryptoMethod === 'btc-direct') {
          startBtcDirectPayment(item, card.querySelector('.payment-area'));
        } else {
          showAssetChoices(item, card);
        }
      });
    }

    appEl.appendChild(card);
  });
}

async function payWithStars(item) {
  try {
    const { link } = await api('/invoice-link', { itemId: item.id });
    tg.openInvoice(link, (status) => {
      if (status === 'paid') {
        tg.showAlert('Paiement reçu ! Ta commande a bien été enregistrée, on te livre le document sous peu.');
      } else if (status === 'failed') {
        tg.showAlert("Le paiement a échoué, réessaie.");
      }
    });
  } catch (err) {
    tg.showAlert(`Erreur : ${err.message}`);
  }
}

function showAssetChoices(item, card) {
  const area = card.querySelector('.payment-area');
  area.innerHTML = '<div class="assets"></div>';
  const assetsEl = area.querySelector('.assets');

  ASSETS.forEach((asset) => {
    const btn = document.createElement('button');
    btn.className = 'secondary';
    btn.textContent = asset.label;
    btn.addEventListener('click', () => startCryptoPayment(item, asset.code, area));
    assetsEl.appendChild(btn);
  });
}

async function startCryptoPayment(item, assetCode, area) {
  try {
    const payment = await api('/crypto-payment', { itemId: item.id, asset: assetCode });
    area.innerHTML = `
      <p>Envoie exactement <strong>${payment.pay_amount} ${payment.pay_currency.toUpperCase()}</strong> à cette adresse :</p>
      <div class="pay-address">${payment.pay_address}</div>
      <button data-action="check">J'ai payé</button>
    `;
    area.querySelector('[data-action="check"]').addEventListener('click', async () => {
      try {
        const { status } = await api('/crypto-status', { orderId: payment.orderId });
        if (status === 'paid') {
          tg.showAlert('Paiement confirmé ! Ta commande a bien été enregistrée, on te livre le document sous peu.');
        } else {
          tg.showAlert('Pas encore payé (ou en attente de confirmation). Réessaie dans quelques instants.');
        }
      } catch (err) {
        tg.showAlert(`Erreur : ${err.message}`);
      }
    });
  } catch (err) {
    tg.showAlert(`Erreur : ${err.message}`);
  }
}

async function startBtcDirectPayment(item, area) {
  try {
    const payment = await api('/btc-payment', { itemId: item.id });
    area.innerHTML = `
      <p>Envoie exactement <strong>${payment.expectedBtc} BTC</strong> à cette adresse :</p>
      <div class="pay-address">${payment.address}</div>
      <p>Ce montant est valable 20 minutes. La confirmation sur la blockchain peut prendre 10 à 60+ minutes.</p>
      <button data-action="check">J'ai payé</button>
    `;
    area.querySelector('[data-action="check"]').addEventListener('click', async () => {
      try {
        const { status } = await api('/btc-status', { orderId: payment.orderId });
        if (status === 'paid') {
          tg.showAlert('Paiement confirmé ! Ta commande a bien été enregistrée, on te livre le document sous peu.');
        } else if (status === 'pending_confirmation') {
          tg.showAlert('Paiement vu sur le réseau mais pas encore confirmé. Patiente 10 à 60+ minutes puis réessaie.');
        } else if (status === 'expired') {
          tg.showAlert('Cette commande a expiré (le cours a pu changer). Relance le paiement pour un nouveau montant à jour.');
        } else {
          tg.showAlert("Aucun paiement reçu pour l'instant. Vérifie l'adresse et le montant, puis réessaie.");
        }
      } catch (err) {
        tg.showAlert(`Erreur : ${err.message}`);
      }
    });
  } catch (err) {
    tg.showAlert(`Erreur : ${err.message}`);
  }
}

async function init() {
  try {
    const { items } = await api('/catalog');
    renderCatalog(items);
  } catch (err) {
    appEl.innerHTML = `<p>Impossible de charger le catalogue : ${err.message}</p>`;
  }
}

init();
