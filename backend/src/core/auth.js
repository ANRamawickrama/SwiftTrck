import jwt from 'jsonwebtoken';
import { config } from '../config.js';

const demoUsers = [
  { id: 'client-a', username: 'client', password: 'client123', role: 'client' },
  { id: 'driver-a', username: 'driver', password: 'driver123', role: 'driver' },
];

export const demoDriverIds = demoUsers.filter((user) => user.role === 'driver').map((user) => user.id);

export function login(username, password) {
  const user = demoUsers.find((candidate) => candidate.username === username && candidate.password === password);
  if (!user) {
    return null;
  }

  return jwt.sign({ sub: user.id, role: user.role, username: user.username }, config.jwtSecret, { expiresIn: '12h' });
}

export function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ message: 'Missing or invalid authorization header' });
    return;
  }

  const token = authHeader.slice('Bearer '.length);
  try {
    const decoded = jwt.verify(token, config.jwtSecret);
    req.user = decoded;
    next();
  } catch {
    res.status(401).json({ message: 'Invalid or expired token' });
  }
}
