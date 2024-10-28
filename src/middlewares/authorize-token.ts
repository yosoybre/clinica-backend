import jwt from 'jsonwebtoken';
import { Request, Response, NextFunction } from 'express';
import * as dotenv from "dotenv";

dotenv.config();
const JWT_SECRET = process.env.JWT_SECRET;

const authMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const token = req.headers.authorization?.split(' ')[1]; // Obtener el token del encabezado

  if (!token) {
    return res.status(401).json({ message: 'Sin autorización' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET as string);
     // @ts-ignore:
    req.user = decoded; // Cargar la información del usuario en req.user
    
    return next();
  } catch (error) {
    return res.status(401).json({ message: 'Token no válido.' });
  }
};

export default authMiddleware;
