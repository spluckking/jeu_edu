// Le code du jour de l'appli gardienne (6 chiffres), le même que dans le jeu et dans le gardien :
// HMAC-SHA256 de « jeu_edu|code|AAAA-MM-JJ », 4 premiers octets en entier, modulo 1 000 000.
// Utilisé par le rêve du soir pour l'envoyer au parent. La clé n'est jamais dans ce dépôt public :
//   node code-du-jour.mjs <fichier-de-la-clé> [AAAA-MM-JJ]
// Sans date : aujourd'hui, à l'heure de Paris.
import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';

const [fichier, jourDonne] = process.argv.slice(2);
if (!fichier) {
  console.error('Usage : node code-du-jour.mjs <fichier-de-la-clé> [AAAA-MM-JJ]');
  process.exit(1);
}
const cle = readFileSync(fichier, 'utf8').toUpperCase().replace(/[^A-Z2-9]/g, '');
if (cle.length !== 16) {
  console.error('La clé doit avoir 16 caractères.');
  process.exit(1);
}
const jour = jourDonne ?? new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());
if (!/^\d{4}-\d{2}-\d{2}$/.test(jour)) {
  console.error('La date doit être au format AAAA-MM-JJ.');
  process.exit(1);
}
const h = createHmac('sha256', cle).update(`jeu_edu|code|${jour}`).digest();
console.log(`${jour} ${String(h.readUInt32BE(0) % 1_000_000).padStart(6, '0')}`);
