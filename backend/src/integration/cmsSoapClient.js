import axios from 'axios';
import { XMLBuilder, XMLParser } from 'fast-xml-parser';
import { config } from '../config.js';

const builder = new XMLBuilder({ ignoreAttributes: false });
const parser = new XMLParser({ ignoreAttributes: false });

export async function createOrderInCms(order) {
  const xmlBody = builder.build({
    Envelope: {
      Body: {
        CreateOrderRequest: {
          orderId: order.orderId,
          clientId: order.clientId,
          address: order.deliveryAddress,
          packageCount: String(order.packageCount),
        },
      },
    },
  });

  const response = await axios.post(config.cmsUrl, xmlBody, {
    headers: { 'content-type': 'text/xml' },
    timeout: 5000,
  });

  const payload = parser.parse(response.data);
  const result = payload?.Envelope?.Body?.CreateOrderResponse;

  if (!result || result.status !== 'OK') {
    throw new Error('CMS rejected order');
  }

  return {
    cmsRef: result.cmsRef,
  };
}
