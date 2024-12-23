import { Router } from "express";
import { Request, Response } from "express";
import { OrderModel } from "../models/order";
import { ProductModel } from "../models/product";
import { InventoryMovementModel } from "../models/inventory";
import authMiddleware from "../middlewares/authorize-token";
import authorizeRoles from "../middlewares/authorize-roles";
import mongoose from "mongoose";
import { LabAnalysisModel } from "../models/lab-analysis";

const router = Router();

// Create an order
// Create an order
router.post(
  "/",
  authMiddleware,
  authorizeRoles(["admin", "nurse"]),
  async (req: Request, res: Response) => {
    try {
      const { admission_id, products, analysis } = req.body;
      //@ts-ignore
      const userId = req.person._id;

      let total = 0;
      const processedProducts = [];
      const processedAnalysis = [];

      // Validate stock, fetch sale_price, and calculate total
      for (const item of products) {
        const product = await ProductModel.findById(item.product_id);
        if (!product) {
          return res
            .status(404)
            .json({ message: `Producto ${item.product_id} no encontrado.` });
        }

        if (product.stock < item.quantity) {
          return res.status(400).json({
            message: `Existencias insuficientes para el producto ${product.name}.`,
          });
        }

        const salePrice = product.sale_price; // Extract sale price
        total += item.quantity * salePrice;

        processedProducts.push({
          product_id: product._id,
          quantity: item.quantity,
          price: salePrice, // Use sale_price
          total: salePrice * item.quantity,
        });
      }

      for (const item of analysis) {
        const labAnalysis = await LabAnalysisModel.findById(item.analysis_id);
        if (!labAnalysis) {
          return res
            .status(404)
            .json({ message: `Análisis ${item.analysis_id} no encontrado.` });
        }

        total += labAnalysis.price;

        processedAnalysis.push({
          analysis_id: labAnalysis._id,
          price: labAnalysis.price,
        });
      }

      // Create the order
      const order = new OrderModel({
        ...(admission_id && { admission_id }),
        products: processedProducts,
        analysis: processedAnalysis,
        total,
        created_by: userId,
      });

      await order.save();

      // Generate the folio based on the last 6 characters of the order ID
      // Generate the folio based on the last 6 characters of the order ID
      const lastFolio = order._id.toString().slice(-6).toUpperCase();

      // Generate DDMMAA
      const date = new Date();
      const day = String(date.getDate()).padStart(2, "0");
      const month = String(date.getMonth() + 1).padStart(2, "0");
      const year = String(date.getFullYear()).slice(-2); // Last 2 digits of the year
      const datePrefix = `${day}${month}${year}`;

      // Concatenate to form the full folio
      const fullFolio = `${datePrefix}-${lastFolio}`;

      // Update the order with the generated folio
      order.folio = fullFolio;
      await order.save();

      res
        .status(201)
        .json({ message: "Orden creada exitosamente.", data: order });
    } catch (error) {
      console.error(error);
      res.status(500).json({
        message: "Ocurrió un error en la creación de la orden.",
        error,
      });
    }
  }
);

// Complete an order
router.put(
  "/:id/complete",
  authMiddleware,
  authorizeRoles(["admin", "ceucondi"]),
  async (req: Request, res: Response) => {
    try {
      const { id } = req.params;

      const order = await OrderModel.findById(id).populate(
        "products.product_id"
      );
      if (!order || order.status !== "pending") {
        return res
          .status(404)
          .json({ message: "Orden no encontrada o ya procesada" });
      }

      for (const item of order.products) {
        const product = await ProductModel.findById(item.product_id);

        if (!product || product.stock < item.quantity) {
          return res.status(400).json({
            message: `No hay existencias suficientes del producto: ${product?.name}.`,
          });
        }

        product.stock -= item.quantity;
        await product.save();

        const movement = new InventoryMovementModel({
          product_id: item.product_id,
          type: "exit",
          quantity: item.quantity,
          current_stock: product.stock,
          order_id: order._id,
          created_by: order.created_by,
          ...(order.admission_id && { admission_id: order.admission_id }),
        });

        await movement.save();
      }

      order.status = "completed";
      // @ts-ignore
      order.status_changed_by = req.person._id;
      order.status_changed_at = new Date();
      await order.save();

      res
        .status(200)
        .json({ message: "Order completed successfully.", data: order });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: "Error completing the order.", error });
    }
  }
);

router.put(
  "/:id/cancel",
  authMiddleware,
  authorizeRoles(["admin", "nurse", "ceucondi"]),
  async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { reason } = req.body;

      // @ts-ignore
      const { roles, _id: currentUserId } = req.person;

      const order = await OrderModel.findById(id);
      if (!order) {
        return res.status(404).json({ message: "Orden no encontrada." });
      }

      if (order.status !== "created" && order.status !== "pending") {
        return res.status(400).json({
          message:
            "Solo se pueden cancelar órdenes con estado 'Creada' o 'Pendiente'.",
        });
      }

      if (
        roles.includes("nurse") &&
        order.created_by.toString() !== currentUserId.toString()
      ) {
        return res.status(403).json({
          message: "Acceso denegado: No tienes permiso para cancelar la orden.",
        });
      }

      order.status = "canceled";
      order.cancellation_reason = reason;
      // @ts-ignore
      order.status_changed_by = req.person._id;
      order.status_changed_at = new Date();
      await order.save();

      res.status(200).json({
        message: "Orden cancelada exitosamente.",
        data: order,
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({
        message: "Error al cancelar la orden.",
        error,
      });
    }
  }
);

router.put(
  "/:id/status/pending",
  authMiddleware,
  authorizeRoles(["admin", "nurse"]),
  async (req: Request, res: Response) => {
    try {
      const { id } = req.params;

      // @ts-ignore
      const { roles, _id: currentUserId } = req.person;

      const order = await OrderModel.findById(id);
      if (!order) {
        return res.status(404).json({ message: "Orden no encontrada." });
      }

      if (order.status !== "created") {
        return res.status(400).json({
          message:
            "Solo se pueden cambiar a 'Penditente' órdenes con estado 'Creado'.",
        });
      }

      // Verificación adicional para el rol nurse
      if (
        roles.includes("nurse") &&
        order.created_by.toString() !== currentUserId.toString()
      ) {
        return res.status(403).json({
          message:
            "Acceso denegado: no tienes los permisos para enviar la orden.",
        });
      }

      order.status =
        !order.products.length && !!order.analysis.length
          ? "completed"
          : "pending";
      // @ts-ignore
      order.status_changed_by = req.person._id;
      order.status_changed_at = new Date();
      await order.save();

      res.status(200).json({
        message: "Estado de la orden actualizado a 'Pendiente'.",
        data: order,
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({
        message: "Error al cambiar el estado de la orden.",
        error,
      });
    }
  }
);

router.get(
  "/",
  authMiddleware,
  authorizeRoles(["admin", "nurse", "ceucondi"]),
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

      const orders = await OrderModel.find(query)
        .populate({
          path: "created_by",
          select: "full_name",
        })
        .sort(sort)
        .skip((pageNumber - 1) * limitNumber)
        .limit(limitNumber);

      const total = await OrderModel.countDocuments(query);
      const totalPages = Math.ceil(total / limitNumber);

      // @ts-ignore
      const userRoles = req.person?.roles || [];
      const isAdmin = userRoles.includes("admin");

      const sanitizedOrders = orders.map((order) => {
        const sanitizedOrder: any = order.toObject(); // Convierte el documento Mongoose a un objeto JS

        if (!isAdmin) {
          // Eliminar precios y totales si el usuario no es admin
          sanitizedOrder.products = sanitizedOrder.products.map(
            (product: any) => {
              const { price, total, ...rest } = product;
              return rest;
            }
          );
          sanitizedOrder.analysis = sanitizedOrder.analysis.map(
            (analysis: any) => {
              const { price, ...rest } = analysis;
              return rest;
            }
          );
          delete sanitizedOrder.total;
        }

        return sanitizedOrder;
      });

      res.status(200).json({
        total_items: total,
        total_pages: totalPages,
        current_page: pageNumber,
        data: sanitizedOrders,
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: "Error al obtener las órdenes.", error });
    }
  }
);

router.get(
  "/status-count",
  authMiddleware,
  authorizeRoles(["admin", "nurse", "ceucondi"]),
  async (req, res) => {
    try {
      const statusCounts = await OrderModel.aggregate([
        {
          $group: {
            _id: "$status", // Agrupa por el campo `status`
            count: { $sum: 1 }, // Cuenta los documentos por cada grupo
          },
        },
        {
          $project: {
            status: "$_id", // Renombrar `_id` a `status`
            count: 1, // Incluye el campo `count`
            _id: 0, // Excluir `_id`
          },
        },
      ]);

      res.status(200).json({
        success: true,
        data: statusCounts,
      });
    } catch (error: any) {
      console.error("Error counting orders by status:", error);
      res.status(500).json({
        success: false,
        message: "Error counting orders by status",
        error: error.message,
      });
    }
  }
);

router.get(
  "/:id",
  authMiddleware,
  authorizeRoles(["admin", "nurse", "ceucondi"]),
  async (req: Request, res: Response) => {
    try {
      const { id } = req.params;

      // Busca la orden por su ID
      const order = await OrderModel.findById(id)
        .populate({
          path: "created_by",
          select: "full_name",
        })
        .populate({
          path: "status_changed_by",
          select: "full_name",
        });

      if (!order) {
        return res
          .status(404)
          .json({ message: `Orden con ID ${id} no encontrada.` });
      }

      // @ts-ignore
      const userRoles = req.person?.roles || [];
      const isAdmin = userRoles.includes("admin");

      // Sanitizar la orden según el rol
      const sanitizedOrder: any = order.toObject(); // Convierte el documento Mongoose a un objeto JS

      if (!isAdmin) {
        // Eliminar precios y totales si el usuario no es admin
        sanitizedOrder.products = sanitizedOrder.products.map(
          (product: any) => {
            const { price, total, ...rest } = product;
            return rest;
          }
        );
        sanitizedOrder.analysis = sanitizedOrder.analysis.map(
          (analysis: any) => {
            const { price, ...rest } = analysis;
            return rest;
          }
        );
        delete sanitizedOrder.total;
      }

      // Enviar la respuesta con los datos sanitizados
      res.status(200).json(sanitizedOrder);
    } catch (error) {
      console.error(error);
      res
        .status(500)
        .json({ message: "Error al obtener la orden por ID.", error });
    }
  }
);

router.put(
  "/:id",
  authMiddleware,
  authorizeRoles(["admin", "nurse"]),
  async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { admission_id, products, analysis } = req.body;

      // @ts-ignore
      const { roles, _id: currentUserId } = req.person;

      // Buscar la orden por ID
      const order = await OrderModel.findById(id);
      if (!order) {
        return res
          .status(404)
          .json({ message: `Orden con ID ${id} no encontrada.` });
      }

      // Verificación adicional para el rol nurse
      if (
        roles.includes("nurse") &&
        order.created_by.toString() !== currentUserId.toString()
      ) {
        return res.status(403).json({
          message:
            "Acceso denegado: no tienes los permisos para editar la orden.",
        });
      }

      let total = 0;
      const processedProducts = [];
      const processedAnalysis = [];

      // Si hay productos, validar existencias, calcular total y procesar
      if (products && products.length > 0) {
        for (const item of products) {
          const product = await ProductModel.findById(item.product_id);
          if (!product) {
            return res
              .status(404)
              .json({ message: `Producto ${item.product_id} no encontrado.` });
          }

          if (product.stock < item.quantity) {
            return res.status(400).json({
              message: `Existencias insuficientes para el producto ${product.name}.`,
            });
          }

          const salePrice = product.sale_price;
          total += item.quantity * salePrice;

          processedProducts.push({
            product_id: product._id,
            quantity: item.quantity,
            price: salePrice,
            total: salePrice * item.quantity,
          });
        }
        order.products = processedProducts;
      }

      if (analysis && analysis.length) {
        for (const item of analysis) {
          const labAnalysis = await LabAnalysisModel.findById(item.analysis_id);
          if (!labAnalysis) {
            return res
              .status(404)
              .json({ message: `Análisis ${item.analysis_id} no encontrado.` });
          }

          total += labAnalysis.price;

          processedAnalysis.push({
            analysis_id: labAnalysis._id,
            price: labAnalysis.price,
          });
        }
        order.analysis = processedAnalysis;
      }

      // Actualizar `admission_id` si se proporciona
      if (admission_id) {
        order.admission_id = admission_id;
      }

      // Recalcular total si se modificaron productos
      if (
        (products && products.length > 0) ||
        (analysis && analysis.length > 0)
      ) {
        order.total = total;
      }

      // Guardar los cambios en la orden
      await order.save();

      res
        .status(200)
        .json({ message: "Orden actualizada exitosamente.", data: order });
    } catch (error) {
      console.error(error);
      res.status(500).json({
        message: "Ocurrió un error al actualizar la orden.",
        error,
      });
    }
  }
);

router.get(
  "/total/:admissionId",
  authMiddleware,
  authorizeRoles(["admin"]),
  async (req: Request, res: Response) => {
    const { admissionId } = req.params;

    try {
      // Llamamos a la función reusable para obtener el total
      const total = await getTotalByAdmissionId(admissionId);

      // Si la función devuelve un total, lo enviamos en la respuesta
      res.status(200).json({ total });
    } catch (error) {
      // Si ocurre un error, respondemos con el mensaje correspondiente
      res.status(400).json({ message: (error as Error).message });
    }
  }
);

const getTotalByAdmissionId = async (admissionId: string) => {
  try {
    // Validar que admissionId sea un ObjectId válido
    if (!mongoose.Types.ObjectId.isValid(admissionId)) {
      throw new Error("Invalid admission_id");
    }

    // Agregación para calcular la sumatoria del campo 'total'
    const result = await OrderModel.aggregate([
      {
        $match: {
          admission_id: new mongoose.Types.ObjectId(admissionId),
          status: "completed",
        }, // Filtrar por admission_id
      },
      {
        $group: {
          _id: null, // No agrupamos por un campo específico
          totalSum: { $sum: "$total" }, // Sumatoria del campo 'total'
        },
      },
    ]);

    // Si no se encuentra ninguna orden
    if (result.length === 0) {
      throw new Error("No orders found for this admission_id");
    }

    // Retornar la sumatoria
    return result[0].totalSum;
  } catch (error) {
    throw error; // Lanzar el error para que lo maneje quien llame a la función
  }
};

router.put(
  "/:id/add-products",
  authMiddleware,
  authorizeRoles(["admin"]),
  async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { products } = req.body; // Lista de productos con { product_id, quantity, price }

      if (!Array.isArray(products) || products.length === 0) {
        return res
          .status(400)
          .json({ message: "Debe proporcionar una lista de productos." });
      }

      // Validar la orden
      const order = await OrderModel.findById(id);
      if (!order || order.status !== "completed") {
        return res
          .status(404)
          .json({ message: "Orden no encontrada o no está completada." });
      }

      if (order.payment_status !== "unpaid") {
        return res.status(400).json({ message: "Esta orden ya está pagada." });
      }

      let totalAdded = 0;

      for (const { product_id, quantity, price } of products) {
        // Validar el producto
        const product = await ProductModel.findById(product_id);
        if (!product) {
          return res
            .status(404)
            .json({ message: `Producto no encontrado: ${product_id}.` });
        }

        if (product.stock < quantity) {
          return res.status(400).json({
            message: `No hay existencias suficientes del producto: ${product.name}.`,
          });
        }

        // Reducir el stock del producto
        product.stock -= quantity;
        await product.save();

        // Crear un movimiento de inventario
        const movement = new InventoryMovementModel({
          product_id,
          type: "exit",
          quantity,
          current_stock: product.stock,
          order_id: order._id,
          // @ts-ignore
          created_by: req.person._id,
          ...(order.admission_id && { admission_id: order.admission_id }),
        });
        await movement.save();

        // Calcular el total para este producto y agregarlo a la orden
        const productTotal = quantity * price;
        order.products.push({
          product_id,
          quantity,
          price,
          total: productTotal,
        });

        totalAdded += productTotal;
      }

      // Actualizar el total de la orden
      order.total += totalAdded;
      await order.save();

      res.status(200).json({
        message: "Productos agregados a la orden correctamente.",
        data: order,
      });
    } catch (error) {
      console.error(error);
      res
        .status(500)
        .json({ message: "Error al agregar productos a la orden.", error });
    }
  }
);



export { getTotalByAdmissionId };

export default router;
