import { Router } from "express";
import { RoomModel } from "../models/room"; // Asegúrate de ajustar la ruta según tu estructura de carpetas
import { Request, Response } from "express";
import authorizeRoles from "../middlewares/authorize-roles";
import authMiddleware from "../middlewares/authorize-token";

const router = Router();

// Validación para verificar que el número de habitación esté entre 21 y 51
const isRoomNumberValid = (number: number): boolean =>
  number >= 21 && number <= 51;

router.post(
  "/",
  authMiddleware,
  authorizeRoles(["admin"]),
  async (req: Request, res: Response) => {
    try {
      const { number, description } = req.body;

      if (!isRoomNumberValid(number)) {
        return res
          .status(400)
          .json({
            message: "El número de la habitación debe estar entre 21 y 51",
          });
      }

      const existingRoom = await RoomModel.findOne({
        number,
        status: { $ne: "deleted" },
      });
      if (existingRoom) {
        return res
          .status(400)
          .json({ message: "Esa habitación ya fue creada." });
      }

      const room = new RoomModel({ number, description, status: "available" });
      await room.save();

      res
        .status(201)
        .json({
          message: "La habitación fue creada de manera exitosa",
          data: room,
        });
    } catch (error) {
      //console.log(error);
      return res
        .status(500)
        .json({ message: "Error al obtener habitación", error });
    }
  }
);
// Obtener todas las habitaciones
router.get(
  "/",
  authMiddleware,
  authorizeRoles(["admin", 'nurse', 'receptionist']),
  async (req: Request, res: Response) => {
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

      const rooms = await RoomModel.find(query)
        .sort(sort) // Aplicar el ordenamiento
        .skip((pageNumber - 1) * limitNumber) // Saltar los resultados de las páginas anteriores
        .limit(limitNumber);

      const total = await RoomModel.countDocuments(query);
      const totalPages = Math.ceil(total / limitNumber);

      return res.json({
        total_items: total,
        total_pages: totalPages,
        current_page: pageNumber,
        data: rooms,
      });
    } catch (error) {
      return res
        .status(500)
        .json({ message: "Error al obtener habitación", error });
    }
  }
);

/**
 * GET /api/rooms/status-count
 * Endpoint que cuenta las habitaciones agrupadas por estado.
 */
router.get("/status-count", async (req, res) => {
  try {
    const statusCounts = await RoomModel.aggregate([
      {
        $group: {
          _id: "$status", // Agrupa por el campo `status`
          count: { $sum: 1 }, // Cuenta los documentos por cada grupo
        },
      },
      {
        $project: {
          status: "$_id", // Renombrar `_id` a `status`
          count: 1, // Incluir el campo `count`
          _id: 0, // Excluir `_id`
        },
      },
    ]);

    res.status(200).json({
      success: true,
      data: statusCounts,
    });
  } catch (error: any) {
    console.error("Error counting rooms by status:", error);
    res.status(500).json({
      success: false,
      message: "Error counting rooms by status",
      error: error.message,
    });
  }
});

// Obtener una habitación por ID
router.get(
  "/:id",
  authMiddleware,
  authorizeRoles(["admin", 'nurse']),
  async (req: Request, res: Response) => {
    const roomId = req.params.id;

    try {
      const room = await RoomModel.findById(roomId);

      if (!room) {
        return res.status(404).json({
          message: "Habitación no encontrada",
        });
      }
      return res.status(200).json(room);
    } catch (error) {
      return res.status(500).json({
        message: "Error al obtener habitación",
        error,
      });
    }
  }
);

// Actualizar una habitación por ID
router.put(
  "/:id",
  authMiddleware,
  authorizeRoles(["admin"]),
  async (req: Request, res: Response) => {
    const { id } = req.params;
    const { description, status } = req.body;

    try {
      const updatedRoom = await RoomModel.findByIdAndUpdate(
        id,
        { description, status },
        { new: true }
      );
      if (!updatedRoom) {
        return res.status(404).json({
          message: "Habitación no encotrada",
        });
      }
      return res.status(200).json({
        message: "Datos de la habitación actualizados con éxito",
        data: updatedRoom,
      });
    } catch (error) {
      return res.status(400).json({
        message: "Error al editar datos de la habitación",
        error,
      });
    }
  }
);

// Eliminar una habitación por ID
router.delete(
  "/:id",
  authMiddleware,
  authorizeRoles(["admin"]),
  async (req: Request, res: Response) => {
    const { id } = req.params;

    try {
      const room = await RoomModel.findById(id);
      if (!room) {
        return res.status(404).json({
          message: "Habitación no encontrada",
        });
      }

      // Verificar si la habitación está desocupada
      if (room.status === "occupied") {
        return res.status(400).json({
          message: "La habitación está ocupada. No se puede eliminar",
        });
      }

      room.status = "deleted";
      await room.save();

      return res.status(200).json({
        message: "Habitación marcada como eliminada de manera exitosa",
      });
    } catch (error) {
      return res.status(500).json({
        message: "Error al eliminar la habitación",
        error,
      });
    }
  }
);


export default router;
