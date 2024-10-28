import { Request, Response, NextFunction } from 'express';

const authorizeRoles = (allowedRoles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    // Suponiendo que el token se ha verificado y el usuario se ha cargado en `req.user`
     // @ts-ignore:
    const userRoles = req.user?.person?.roles || [];

    if (!userRoles || !userRoles.length) {
      console.log('NO PASA 1')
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
