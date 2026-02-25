import express from 'express';
import { XMLBuilder, XMLParser } from 'fast-xml-parser';

const parser = new XMLParser({ ignoreAttributes: false });
const builder = new XMLBuilder({ ignoreAttributes: false });

export function startCmsMockServer() {
  const app = express();
  app.use(express.text({ type: '*/*' }));

  app.post('/soap', (req, res) => {
    try {
      const payload = parser.parse(req.body);
      const request = payload?.Envelope?.Body?.CreateOrderRequest;
      const orderId = request?.orderId || 'unknown';

      const responseXml = builder.build({
        Envelope: {
          Body: {
            CreateOrderResponse: {
              status: 'OK',
              cmsRef: `CMS-${orderId.slice(0, 8)}`,
            },
          },
        },
      });

      res.set('content-type', 'text/xml');
      res.status(200).send(responseXml);
    } catch {
      res.status(500).send('Invalid SOAP request');
    }
  });

  return app.listen(4101, () => {
    console.log('CMS SOAP mock listening on :4101');
  });
}
