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
      return res.status(500).json({ message: "Error checking code" });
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
      return res.status(500).json({ message: "Error generating code" });
    }
  }
);

//GET para obtener el listado de users
//GET para obtener el listado de users
router.get("/", authMiddleware, authorizeRoles(["admin", "user"]), async (req, res) => { 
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

    // Asegurarse de que filters es un string antes de parsearlo
    const query = typeof filters === "string" ? JSON.parse(filters) : {};

    // Construir el objeto de ordenamiento
    const sort = {}; ;
    if (sortBy && typeof sortBy === "string") {
          //@ts-ignore
      sort[`${sortBy}`] = order === "desc" ? -1 : 1; // -1 para descendente, 1 para ascendente
    }

    let selectFields = "";
    //@ts-ignore
    if (!req.person?.roles.includes("admin")) {
      selectFields = "-password -code";
    }

    const users = await UserModel.find(query)
      .select(selectFields)
      .sort(sort)
      .skip((pageNumber - 1) * limitNumber)
      .limit(limitNumber);

    const total = await UserModel.countDocuments(query);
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

      let selectFields = "";
    //@ts-ignore
    if (!req.person?.roles.includes("admin")) {
      selectFields = "-password -code";
    }
      // Buscar la persona por ID
      const user = await UserModel.findById(userId).select(selectFields);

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
