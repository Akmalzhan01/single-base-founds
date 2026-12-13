// Мелдештин башкы админин түзөт же сырсөзүн жаңылайт.
// Колдонуу (server/ папкасынан):
//   node scripts/meldesh-admin.js <логин> <сырсөз> "Аты Жөнү"
// .env ушул папкада, server/ ичинде же долбоордун тамырында болушу мүмкүн (Hetzner'да — тамырда)
const path = require('path');
const dotenv = require('dotenv');
for (const p of ['.env', path.join(__dirname, '../.env'), path.join(__dirname, '../../.env')]) dotenv.config({ path: p, quiet: true });
if (!process.env.MONGO_URI) {
  console.log('MONGO_URI табылган жок: .env файлын текшериңиз');
  process.exit(1);
}
require('../src/config/db'); // DNS_SERVERS (.env) — Windows'тагы querySrv катасы үчүн
const mongoose = require('mongoose');
const { Admin } = require('../src/meldesh/models');

(async () => {
  const [login, password, ...nameParts] = process.argv.slice(2);
  if (!login || !password) {
    console.log('Колдонуу: node scripts/meldesh-admin.js <логин> <сырсөз> "Аты Жөнү"');
    process.exit(1);
  }
  if (password.length < 8) {
    console.log('Сырсөз кеминде 8 белги болушу керек');
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGO_URI);
  const key = login.toLowerCase();
  let admin = await Admin.findOne({ login: key });
  if (admin) {
    admin.password = password;
    admin.role = 'owner';
    admin.isActive = true;
    admin.tokenVersion += 1;
    if (nameParts.length) admin.name = nameParts.join(' ');
    await admin.save();
    console.log(`Жаңыланды: ${key} (башкы админ)`);
  } else {
    admin = await Admin.create({ login: key, password, name: nameParts.join(' ') || key, role: 'owner' });
    console.log(`Түзүлдү: ${key} (башкы админ)`);
  }
  await mongoose.disconnect();
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
