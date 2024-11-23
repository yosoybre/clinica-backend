import { Router } from "express";
import { ProductModel } from "../models/product"; // Para validar stock en entradas/salidas
import { Request, Response } from "express";
import authorizeRoles from "../middlewares/authorize-roles";
import authMiddleware from "../middlewares/authorize-token";
import { InventoryMovementModel } from "../models/inventory";

const router = Router();

// Registrar un movimiento de inventario
router.post(
  "/",
  authMiddleware,
  authorizeRoles(["admin", "inventory_manager"]),
  async (req: Request, res: Response) => {
    try {
      const { product_id, type, quantity, reason, admission_id } = req.body;

      // Validar que el producto exista
      const product = await ProductModel.findById(product_id);
      if (!product) {
        return res.status(404).json({ message: "Producto no encontrado." });
      }

      // Calcular cambio de stock según el tipo de movimiento
      const stockChange = type === "entry" ? quantity : -quantity;

      // Validar stock para salidas
      if (type === "exit" && product.stock + stockChange < 0) {
        return res
          .status(400)
          .json({ message: "Stock insuficiente para la salida." });
      }

      // @ts-ignore
      const userId = req.person._id;

      product.stock += stockChange;

      // Registrar el movimiento
      const movement = new InventoryMovementModel({
        product_id,
        type,
        quantity,
        reason,
        ...(admission_id && { admission_id }),
        created_by: userId,
        current_stock: product.stock
      });

      await movement.save();

      // Actualizar el stock del producto
      await product.save();


      res.status(201).json({
        message: `Movimiento de ${
          type === "entry" ? "entrada" : "salida"
        } registrado exitosamente.`,
        data: movement,
      });
    } catch (error) {
      console.error(error);
      res
        .status(500)
        .json({ message: "Error al registrar el movimiento.", error });
    }
  }
);

// Obtener todos los movimientos
router.get(
  "/",
  authMiddleware,
  authorizeRoles(["admin", "inventory_manager"]),
  async (req: Request, res: Response) => {
    try {
      const {
        page = "1",
        limit = "10",
        sortBy,
        order = "asc",
        filters = "{}",
      } = req.query;

      const pageNumber = parseInt(page as string, 10);
      const limitNumber = parseInt(limit as string, 10);

      let query = {};
      try {
        query = JSON.parse(filters as string);
      } catch (error) {
        return res
          .status(400)
          .json({ message: "Los filtros proporcionados no son válidos" });
      }

      const sort: any = {};
      if (sortBy) sort[sortBy as string] = order === "desc" ? -1 : 1;

      const movements = await InventoryMovementModel.find(query)
        .populate("product_id", "name")
        .populate("admission_id", "patient_id")
        .populate("created_by", "full_name")
        .sort(sort)
        .skip((pageNumber - 1) * limitNumber)
        .limit(limitNumber);

      const total = await InventoryMovementModel.countDocuments(query);
      const totalPages = Math.ceil(total / limitNumber);

      res.status(200).json({
        total_items: total,
        total_pages: totalPages,
        current_page: pageNumber,
        data: movements,
      });
    } catch (error) {
      console.error(error);
      res
        .status(500)
        .json({ message: "Error al obtener los movimientos.", error });
    }
  }
);

// Obtener un movimiento por ID
router.get(
  "/:id",
  authMiddleware,
  authorizeRoles(["admin", "inventory_manager"]),
  async (req: Request, res: Response) => {
    try {
      const movement = await InventoryMovementModel.findById(req.params.id)
        .populate("product_id", "name")
        .populate("admission_id", "patient_name")
        .populate("created_by", "full_name");

      if (!movement) {
        return res.status(404).json({ message: "Movimiento no encontrado." });
      }

      res.status(200).json(movement);
    } catch (error) {
      console.error(error);
      res
        .status(500)
        .json({ message: "Error al obtener el movimiento.", error });
    }
  }
);

// Actualizar un movimiento por ID
router.put(
  "/:id",
  authMiddleware,
  authorizeRoles(["admin"]),
  async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { reason } = req.body;

      const updatedMovement = await InventoryMovementModel.findByIdAndUpdate(
        id,
        { reason },
        { new: true }
      );

      if (!updatedMovement) {
        return res.status(404).json({ message: "Movimiento no encontrado." });
      }

      res.status(200).json({
        message: "Movimiento actualizado exitosamente.",
        data: updatedMovement,
      });
    } catch (error) {
      console.error(error);
      res
        .status(500)
        .json({ message: "Error al actualizar el movimiento.", error });
    }
  }
);

// Eliminar un movimiento por ID
router.delete(
  "/:id",
  authMiddleware,
  authorizeRoles(["admin"]),
  async (req: Request, res: Response) => {
    try {
      const movement = await InventoryMovementModel.findById(req.params.id);

      if (!movement) {
        return res.status(404).json({ message: "Movimiento no encontrado." });
      }

      await movement.deleteOne();

      res.status(200).json({
        message: "Movimiento eliminado exitosamente.",
      });
    } catch (error) {
      console.error(error);
      res
        .status(500)
        .json({ message: "Error al eliminar el movimiento.", error });
    }
  }
);

export default router;
