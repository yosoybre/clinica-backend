import jwt from 'jsonwebtoken';
import { Request, Response, NextFunction } from 'express';
import * as dotenv from "dotenv";

dotenv.config();
const JWT_SECRET = process.env.JWT_SECRET;

const authMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const token = req.headers.authorization?.split(' ')[1];

  if (!token) {
    return res.status(401).json({ message: 'Sin autorización' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET as string) as any;

    // Asegúrate de que `decoded` incluya los roles directamente en `req.person.roles`
    // @ts-ignore
    req.person = {
      _id: decoded.person._id,
      roles: decoded.person.roles  // roles directamente en req.person.roles
    };

    // @ts-ignore
    req.user = {
      _id: decoded.user._id,
    };

    return next();
  } catch (error) {
    return res.status(401).json({ message: 'Token no válido.' });
  }
};

export default authMiddleware;
