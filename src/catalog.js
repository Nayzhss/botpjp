// Modifie cette liste pour ajouter/retirer/repricer des services.
// Rien d'autre dans le code n'a besoin de changer quand tu edites ce fichier.
export const catalog = [
  {
    id: 'facture',
    name: 'Facture',
    description: 'Document de facture personnalise, livre apres paiement.',
    priceStars: 250, // Telegram Stars (entier, XTR n'a pas de decimales)
    priceEUR: 4.99, // prix de reference en EUR, utilise pour le paiement crypto (price_currency=eur)
  },
  {
    id: 'jdd',
    name: 'JDD',
    description: 'Jeu de donnees personnalise, livre apres paiement.',
    priceStars: 1000,
    priceEUR: 4.99,
  },
];

export function getItem(id) {
  return catalog.find((item) => item.id === id);
}
