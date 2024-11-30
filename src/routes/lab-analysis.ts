import { Router } from "express";
import { LabAnalysisModel } from "../models/lab-analysis";
import { Request, Response } from "express";
import authorizeRoles from "../middlewares/authorize-roles";
import authMiddleware from "../middlewares/authorize-token";

const router = Router();

// Crear un análisis de laboratorio
router.post(
  "/",
  authMiddleware,
  authorizeRoles(["admin"]),
  async (req: Request, res: Response) => {
    try {
      const { name, price } = req.body;

      // Validación adicional
      if (!name || price === undefined) {
        return res.status(400).json({ message: "El nombre y el precio son obligatorios." });
      }

      const analysis = new LabAnalysisModel({ name, price });
      await analysis.save();

      return res.status(201).json({
        message: "El análisis fue creado exitosamente",
        data: analysis,
      });
    } catch (error) {
      return res.status(500).json({
        message: "Error al crear el análisis",
        error,
      });
    }
  }
);

// Obtener todos los análisis
router.get(
  "/",
  authMiddleware,
  authorizeRoles(["admin"]),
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
      const query = JSON.parse(filters as string);
      const sort = sortBy ? { [sortBy as string]: order === "desc" ? -1 : 1 } : {};

      const analyses = await LabAnalysisModel.find(query)
        .sort(sort as any)
        .skip((pageNumber - 1) * limitNumber)
        .limit(limitNumber);

      const total = await LabAnalysisModel.countDocuments(query);
      const totalPages = Math.ceil(total / limitNumber);

      return res.json({
        total_items: total,
        total_pages: totalPages,
        current_page: pageNumber,
        data: analyses,
      });
    } catch (error) {
      return res.status(500).json({
        message: "Error al obtener los análisis",
        error,
      });
    }
  }
);

// Obtener un análisis por ID
router.get(
  "/:id",
  authMiddleware,
  authorizeRoles(["admin"]),
  async (req: Request, res: Response) => {
    try {
      const analysis = await LabAnalysisModel.findById(req.params.id);

      if (!analysis) {
        return res.status(404).json({ message: "Análisis no encontrado" });
      }

      return res.status(200).json(analysis);
    } catch (error) {
      return res.status(500).json({
        message: "Error al obtener el análisis",
        error,
      });
    }
  }
);

// Actualizar un análisis por ID
router.put(
  "/:id",
  authMiddleware,
  authorizeRoles(["admin"]),
  async (req: Request, res: Response) => {
    const { name, price } = req.body;

    try {
      const updatedAnalysis = await LabAnalysisModel.findByIdAndUpdate(
        req.params.id,
        { name, price },
        { new: true }
      );

      if (!updatedAnalysis) {
        return res.status(404).json({ message: "Análisis no encontrado" });
      }

      return res.status(200).json({
        message: "El análisis fue actualizado exitosamente",
        data: updatedAnalysis,
      });
    } catch (error) {
      return res.status(500).json({
        message: "Error al actualizar el análisis",
        error,
      });
    }
  }
);

router.delete(
    "/:id",
    authMiddleware,
    authorizeRoles(["admin"]),
    async (req: Request, res: Response) => {
      try {
        const { id } = req.params;
  
        const analysis = await LabAnalysisModel.findById(id);
  
        if (!analysis) {
          return res.status(404).json({
            message: "Análisis no encontrado",
          });
        }
  
        if (analysis.deleted) {
          return res.status(400).json({
            message: "El análisis ya está marcado como eliminado.",
          });
        }
  
        analysis.deleted = true;
        await analysis.save();
  
        return res.status(200).json({
          message: "Análisis eliminado de manera lógica con éxito.",
          data: analysis,
        });
      } catch (error) {
        return res.status(500).json({
          message: "Error al eliminar el análisis",
          error,
        });
      }
    }
  );

export default router;
