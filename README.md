# telegram-service-bot

Bot Telegram pour vendre des services (documents) payables en Telegram Stars ou en crypto (via NOWPayments), avec un catalogue accessible en chat classique ou en Mini App (WebApp).

## Mise en place

### 1. Creer le bot Telegram
1. Ouvre Telegram, cherche `@BotFather`.
2. Envoie `/newbot`, choisis un nom puis un identifiant se terminant par `bot`.
3. Copie le token fourni dans `.env` (`BOT_TOKEN`).

Aucune configuration supplementaire n'est necessaire pour les paiements en Stars (XTR) : c'est natif des que le bot existe.

### 2. Creer un compte NOWPayments (paiements crypto)
CryptoBot n'est pas disponible dans toutes les regions (restriction de conformite) ; NOWPayments est utilise a la place.

1. Cree un compte sur https://nowpayments.io.
2. Dans **Store Settings -> API keys**, genere une cle API.
3. Dans les parametres du compte, configure une **adresse de payout** pour chaque crypto que tu veux accepter (BTC, ETH, USDT-TRC20, TON) : sans ca, la creation de paiement echoue.
4. Copie la cle dans `.env` (`NOWPAYMENTS_API_KEY`).
5. Pour tester sans argent reel, utilise le sandbox : cree un compte sur https://sandbox.nowpayments.io et mets `NOWPAYMENTS_API_BASE=https://api-sandbox.nowpayments.io/v1`.

### 2bis. Adresse BTC pour le paiement direct (articles sous le seuil NOWPayments)
NOWPayments impose un montant minimum d'environ 18€ quel que soit l'actif. Pour les articles moins chers (ex. 4,99€), le bot utilise un paiement **BTC direct** vers ta propre adresse, verifie automatiquement via l'explorateur de blocs public Blockstream (gratuit, sans cle).

1. Colle dans `.env` (`BTC_ADDRESS`) l'**adresse publique** de reception d'un wallet BTC que tu controles (Trust Wallet, Ledger, exchange avec retrait, etc.).
2. Ne colle jamais ta cle privee ou ta phrase de recuperation (seed phrase) : le bot n'en a jamais besoin, seulement l'adresse publique pour verifier les paiements entrants.
3. Si `BTC_ADDRESS` est vide, le paiement crypto est simplement indisponible pour les articles sous le seuil (Stars reste disponible).

### 3. Configuration locale
```
cp .env.example .env
```
Remplis les valeurs dans `.env`.

### 4. Installation et lancement
```
npm install
npm start        # ou npm run dev pour un rechargement auto
```
Ceci lance a la fois le bot (long polling) et le serveur Express de la Mini App sur `WEBAPP_PORT` (3000 par defaut).

### 5. Mini App (catalogue en pop up) via ngrok
Telegram exige une URL HTTPS publique pour ouvrir une Mini App, meme en developpement local.

1. Installe ngrok (https://ngrok.com ou `choco install ngrok`), puis une fois : `ngrok config add-authtoken <ton-token>`.
2. Lance le bot (`npm start`) s'il ne tourne pas deja.
3. Dans un autre terminal : `ngrok http 3000` (adapte le port si `WEBAPP_PORT` a ete change).
4. Copie l'URL HTTPS affichee par ngrok (ex. `https://xxxx.ngrok-free.app`) dans `.env` (`WEBAPP_URL`).
5. Relance `npm start` pour que le bouton "Ouvrir le catalogue" apparaisse sur `/start`.
6. Repete les etapes 3-5 a chaque redemarrage de ngrok (URL aleatoire en gratuit, sauf domaine fixe payant).
7. Optionnel : sur BotFather, `/setmenubutton` -> choisis le bot -> texte du bouton -> colle la meme URL, pour avoir un bouton Menu permanent en plus du bouton dans `/start`.

Si `WEBAPP_URL` est vide, le bot fonctionne normalement en mode chat classique (`/catalog`), sans bouton Mini App.

## Modifier le catalogue
Edite `src/catalog.js` : chaque service a un `id`, `name`, `description`, `priceStars` (entier) et `priceEUR` (prix reel en euros, utilise pour le paiement crypto). Redemarre le bot apres modification.

Les cryptos acceptees sont listees dans `ASSETS` (`src/handlers/cryptoPayment.js` et `public/app.js`, meme liste des deux cotes) : `usdttrc20`, `ton`, `btc`, `eth`.

Le routage crypto (NOWPayments vs BTC direct) est decide une seule fois dans `src/pricing.js` (`NOWPAYMENTS_MIN_EUR` : >= ce seuil -> NOWPayments multi-actifs, en dessous -> BTC direct).

## Limites connues (MVP)
- NOWPayments impose un montant minimum d'environ 18€ par paiement crypto (frais reseau), quel que soit l'actif. En dessous de `NOWPAYMENTS_MIN_EUR` (`src/pricing.js`), le bot bascule automatiquement sur le paiement BTC direct (voir ci-dessous) si `BTC_ADDRESS` est configuree, sinon seul Stars est propose.
- Le paiement BTC direct utilise une **adresse partagee** (pas une adresse unique par commande) : l'identification de la commande se fait en associant un montant BTC legerement decale (quelques satoshis, negligeable) a chaque commande. Risque residuel infime de collision avec un paiement externe qui tomberait exactement sur le meme montant.
- Le montant BTC est fige au moment de la commande et **expire apres 20 minutes** si aucun paiement n'est vu (le cours BTC/EUR peut bouger) : passe ce delai, il faut relancer un nouveau paiement pour un montant a jour. Un paiement recu apres expiration reste neanmoins honore des qu'il est detecte.
- La confirmation d'un paiement BTC sur la blockchain peut prendre 10 a 60+ minutes.
- Pas de base de donnees : les commandes sont stockees en memoire (`src/store.js`) et perdues au redemarrage. A remplacer par SQLite/lowdb si besoin de persistance.
- Pas de webhook (NOWPayments IPN ou notification blockchain) : la verification du paiement se fait via un bouton "J'ai paye" (polling manuel), en chat comme dans la Mini App, car il n'y a pas encore d'hebergement permanent avec URL HTTPS publique (ngrok est une solution de test, pas de production).
- Pas de generation reelle de document : apres paiement confirme, le client recoit juste un message de confirmation. La livraison du document reste manuelle pour l'instant.
- L'URL ngrok change a chaque redemarrage du tunnel (offre gratuite) : il faut remettre a jour `WEBAPP_URL` (et le Menu Button BotFather si configure) a chaque fois.
