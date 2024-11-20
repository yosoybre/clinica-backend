import express, { Request, Response } from "express";
import authorizeRoles from "../middlewares/authorize-roles";
import authMiddleware from "../middlewares/authorize-token";
import { UserModel } from "../models/user";

const router = express.Router();

// Función para generar un código numérico de 6 dígitos
const generateCode = (): string => {
  return Math.floor(100000 + Math.random() * 900000).toString(); // Genera un número entre 100000 y 999999
};

router.post(
  "/code/validate",
  authMiddleware,
  authorizeRoles(["admin"]),
  async (req: Request, res: Response) => {
    try {
      const { code } = req.body;

      const user = await UserModel.findOne({ code });

      if (user) {
        return res.status(200).json({ valid: false });
      }

      return res.status(200).json({ valid: true });
    } catch (error) {
      return res.status(500).json({ error: "Error checking code" });
    }
  }
);

/**
 * Función para generar un código único y disponible
 */
async function generateUniqueCode(): Promise<string> {
  let code: string;
  let isCodeTaken: boolean;

  do {
    code = generateCode(); // Llama a tu función de generación de código
    // @ts-ignore
    isCodeTaken = await UserModel.exists({ code });
  } while (isCodeTaken);

  return code;
}

router.get(
  "/code",
  authMiddleware,
  authorizeRoles(["admin"]),
  async (req: Request, res: Response) => {
    try {
      const uniqueCode = await generateUniqueCode(); // Genera un código único
      return res.status(200).json({ code: uniqueCode });
    } catch (error) {
      console.error("Error generating code:", error);
      return res.status(500).json({ error: "Error generating code" });
    }
  }
);

router.get("/", authMiddleware, authorizeRoles(["admin"]), async (req, res) => {
  try {
    const {
      page = "1",
      limit = "10",
      sortBy,
      order = "asc",
      filters = "{}",
    } = req.query;

    // Convertir a números
    const pageNumber = parseInt(page as string, 10);
    const limitNumber = parseInt(limit as string, 10);

    // Construir el objeto de consulta para el filtro
    // @ts-ignore
    const query = JSON.parse(filters);

    // Construir el objeto de ordenamiento
    const sort = {};
    if (sortBy) {
      // @ts-ignore
      sort[sortBy] = order === "desc" ? -1 : 1; // -1 para descendente, 1 para ascendente
    }

    // Obtener la lista de personas paginadas y ordenadas
    // @ts-ignore
    const users = await UserModel.find(query)
      .sort(sort)
      .skip((pageNumber - 1) * limitNumber) // Saltar los resultados de las páginas anteriores
      .limit(limitNumber); // Limitar la cantidad de resultados devueltos

    // Contar el total de personas para calcular el número total de páginas
    // @ts-ignore
    const total = await UserModel.countDocuments(query);

    // Calcular el número total de páginas
    const totalPages = Math.ceil(total / limitNumber);

    return res.json({
      total_items: total,
      total_pages: totalPages,
      current_page: pageNumber,
      data: users,
    });
  } catch (error) {
    return res
      .status(500)
      .json({ message: "Error al obtener la lista de usuarios", error });
  }
});

router.get(
  "/:id",
  authMiddleware,
  authorizeRoles(["admin"]),
  async (req, res) => {
    const userId = req.params.id; // Obtener el ID de los parámetros de la URL

    try {
      // Buscar la persona por ID
      const user = await UserModel.findById(userId);

      // Verificar si la persona existe
      if (!user) {
        return res.status(404).json({ message: "Usuario no encontrado" });
      }

      // Retornar la persona
      res.json({ data: user });
    } catch (error) {
      res.status(500).json({ message: "Error al obtener usuario", error });
    }
  }
);



export default router;
