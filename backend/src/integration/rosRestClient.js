import axios from 'axios';
import { config } from '../config.js';

export async function createRoutePlan(order) {
  const response = await axios.post(
    `${config.rosUrl}/routes/optimize`,
    {
      orderId: order.orderId,
      deliveryAddress: order.deliveryAddress,
      packageCount: order.packageCount,
      priority: order.priority,
      vehicleType: order.vehicleType,
    },
    { timeout: 5000 }
  );

  if (!response.data?.routeId) {
    throw new Error('ROS did not return routeId');
  }

  return response.data;
}
