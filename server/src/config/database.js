import mongoose from 'mongoose';

export function connectDatabase(uri, options) {
  return mongoose.connect(uri, { serverSelectionTimeoutMS: 5000, autoIndex: false, ...options });
}

export function disconnectDatabase() {
  return mongoose.disconnect();
}

export function isDatabaseConnected() {
  return mongoose.connection.readyState === 1;
}
