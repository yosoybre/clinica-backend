import { Request, Response, NextFunction } from 'express';

const authorizeRoles = (allowedRoles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    // Accede a los roles directamente en req.person.roles
    // @ts-ignore
    const userRoles = req.person?.roles || [];

    if (!userRoles.length) {
      return res.status(403).json({ message: 'Acceso denegado: no se encontraron roles.' });
    }

    const hasAccess = userRoles.some((role: string) => allowedRoles.includes(role));

    if (!hasAccess) {
      return res.status(403).json({ message: 'Acceso denegado: rol no autorizado.' });
    }

    next(); // El usuario tiene acceso, continúa con la siguiente función
  };
};

export default authorizeRoles;
