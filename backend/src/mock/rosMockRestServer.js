import express from 'express';

export function startRosMockServer() {
  const app = express();
  app.use(express.json());

  app.post('/routes/optimize', (req, res) => {
    const { orderId, deliveryAddress, priority } = req.body;

    const routeId = `ROS-${orderId.slice(0, 8)}`;
    const etaMinutes = priority === 'high' ? 45 : 90;

    res.json({
      routeId,
      sequence: [deliveryAddress],
      etaMinutes,
      status: 'PLANNED',
    });
  });

  return app.listen(4102, () => {
    console.log('ROS REST mock listening on :4102');
  });
}
