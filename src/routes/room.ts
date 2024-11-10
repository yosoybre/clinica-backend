import { Router } from "express";
import { RoomModel } from "../models/room"; // Asegúrate de ajustar la ruta según tu estructura de carpetas
import { Request, Response } from "express";
import authorizeRoles from "../middlewares/authorize-roles";
import authMiddleware from "../middlewares/authorize-token";

const router = Router();

// Validación para verificar que el número de habitación esté entre 21 y 51
const isRoomNumberValid = (number: number): boolean => number >= 21 && number <= 51;

router.post(
    "/",
    authMiddleware,
    authorizeRoles(["admin"]),
     async (req: Request, res: Response) => {
    try {
      const { number, description, status } = req.body;
  
      if (!isRoomNumberValid(number)) {
        return res.status(400).json({ message: "El número de la habitación debe estar entre 21 y 51" });
      }
  
      const existingRoom = await RoomModel.findOne({ number, status: { $ne: "deleted" } });
      if (existingRoom) {
        return res.status(400).json({ message: "Esa habitación ya fue creada." });
      }
  
      const room = new RoomModel({ number, description, status });
      await room.save();
  
      res.status(201).json({ message: "La habitación fue creada de manera exitosa", room });
    } catch (error) {
      //console.log(error);
        return res.status(500).json({ message: "Error al obtener habitación", error });
      }
  });
// Obtener todas las habitaciones
router.get("/", authMiddleware, authorizeRoles(["admin"]), async (req: Request, res: Response) => {
  try {
    const rooms = await RoomModel.find();
    return res.status(200).json(rooms);
  } catch (error) {
    return res.status(500).json({ message: "Error al obtener habitación", error });
  }
});

// Obtener una habitación por ID
router.get("/:id", authMiddleware, authorizeRoles(["admin"]), async (req: Request, res: Response) => {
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
});

// Actualizar una habitación por ID
router.put("/:id", authMiddleware, authorizeRoles(["admin"]), async (req: Request, res: Response) => {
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
      room: updatedRoom,
    });
  } catch (error) {
    return res.status(400).json({
      message: "Error al editar datos de la habitación",
      error,
    });
  }
});

// Eliminar una habitación por ID
router.delete("/:id", authMiddleware, authorizeRoles(["admin"]), async (req: Request, res: Response) => {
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
});

export default router;
