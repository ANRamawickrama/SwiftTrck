import net from 'net';
import { config } from '../config.js';

export function registerPackageInWms(order) {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host: config.wmsHost, port: config.wmsPort });
    const timeout = setTimeout(() => {
      socket.destroy();
      reject(new Error('WMS timeout'));
    }, 5000);

    socket.on('connect', () => {
      const message = `REGISTER|${order.orderId}|${order.packageCount}|${order.deliveryAddress}\n`;
      socket.write(message);
    });

    socket.on('data', (data) => {
      clearTimeout(timeout);
      const text = data.toString().trim();
      const [status, trackingCode] = text.split('|');
      if (status !== 'OK' || !trackingCode) {
        reject(new Error(`WMS rejected package: ${text}`));
      } else {
        resolve({ trackingCode });
      }
      socket.end();
    });

    socket.on('error', (error) => {
      clearTimeout(timeout);
      reject(error);
    });
  });
}
