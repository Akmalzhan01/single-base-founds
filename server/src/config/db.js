const dns = require('dns');
const mongoose = require('mongoose');

// Кээ бир Windows компьютерлерде Node DNS катары 127.0.0.1ди алат да, mongodb+srv
// дареги табылбайт (querySrv ECONNREFUSED). Ошондо .env'ге DNS_SERVERS=8.8.8.8,1.1.1.1 жазылат.
if (process.env.DNS_SERVERS) {
  dns.setServers(process.env.DNS_SERVERS.split(',').map((s) => s.trim()).filter(Boolean));
}

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI);
    console.log(`MongoDB connected: ${conn.connection.host}`);
  } catch (err) {
    console.error('MongoDB connection error:', err.message);
    process.exit(1);
  }
};

module.exports = connectDB;
