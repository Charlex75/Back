import app from './app.js';
import dbConnect from './config/db.js';
import { config } from './config/index.js';

const start = async () => {
  await dbConnect();

  app.listen(config.port, () => {
    console.log(`🚀 Servidor en http://localhost:${config.port}`);
    console.log(`📡 API en http://localhost:${config.port}/api/user`);
  });
};

start();
