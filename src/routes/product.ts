import express, { Request, Response } from "express";
import { ProductModel } from "../models/product";
import authorizeRoles from "../middlewares/authorize-roles";
import authMiddleware from "../middlewares/authorize-token";

const router = express.Router();

router.post(
  "/",
  authMiddleware,
  authorizeRoles(["admin"]),
  async (req: Request, res: Response) => {
    try {
      const { code, name, description, price, sale_price } = req.body;

      // Validar que los datos mínimos requeridos estén presentes
      if (!name || !price || !sale_price) {
        return res.status(400).json({ message: "Faltan datos requeridos" });
      }

      // Crear un nuevo documento en la colección "Product"
      const newProduct = new ProductModel({
        code,
        name,
        description,
        price,
        sale_price,
        stock: 0,
      });

      // Guardar en la base de datos
      const savedProduct = await newProduct.save();

      return res.status(201).json({
        message: "Producto registrado con éxito",
        data: savedProduct,
      });
    } catch (error) {
      return res
        .status(500)
        .json({ message: "Hubo un error al registrar producto", error });
    }
  }
);

router.get(
  "/",
  authMiddleware,
  authorizeRoles(["admin", 'ceucondi', 'nurse']),
  async (req: Request, res: Response) => {
    try {
      const {
        page = "1",
        limit = "10",
        sortBy,
        order = "asc",
        filters = "{}",
      } = req.query;

      // Convertir `page` y `limit` a números
      const pageNumber = parseInt(page as string, 10);
      const limitNumber = parseInt(limit as string, 10);

      // Convertir los filtros a un objeto
      let query = {};
      try {
        query = JSON.parse(filters as string);
      } catch (error) {
        return res
          .status(400)
          .json({ message: "Los filtros proporcionados no son válidos" });
      }

      // Construir el objeto de ordenamiento
      const sort: Record<string, 1 | -1> = {};
      if (sortBy) {
        sort[sortBy as string] = order === "desc" ? -1 : 1;
      }

      // Obtener la lista de productos con paginación, ordenamiento y filtro
      const products = await ProductModel.find(query)
        .sort(sort) // Aplicar el ordenamiento
        .skip((pageNumber - 1) * limitNumber) // Saltar los resultados de las páginas anteriores
        .limit(limitNumber); // Limitar la cantidad de resultados devueltos

      // Contar el total de productos para calcular el número total de páginas
      const total = await ProductModel.countDocuments(query);

      // Calcular el número total de páginas
      const totalPages = Math.ceil(total / limitNumber);

      // @ts-ignore
      const userRoles = req.person?.roles || [];
      const isAdmin = userRoles.includes("admin");

      const sanitizedProducts = products.map((product) => {
        const sanitizedOrder: any = product.toObject(); // Convierte el documento Mongoose a un objeto JS

        if (!isAdmin) {
          delete sanitizedOrder.total;
          delete sanitizedOrder.price;
          delete sanitizedOrder.sale_price;
        }

        return sanitizedOrder;
      });

      res.status(200).json({
        total_items: total,
        total_pages: totalPages,
        current_page: pageNumber,
        data: sanitizedProducts,
      });
    } catch (error) {
      return res
        .status(500)
        .json({ message: "Error al obtener la lista de productos", error });
    }
  }
);

router.get(
  "/:id",
  authMiddleware,
  authorizeRoles(["admin", 'ceucondi', 'nurse']),
  async (req, res) => {
    const productId = req.params.id; // Obtener el ID de los parámetros de la URL

    try {
      // Buscar producto por ID
      const product = await ProductModel.findById(productId);

      // Verificar si el producto existe
      if (!product) {
        return res.status(404).json({ message: "producto no encontrado" });
      }

      // @ts-ignore
      const userRoles = req.person?.roles || [];
      const isAdmin = userRoles.includes("admin");

      // Sanitizar la orden según el rol
      const sanitizedProduct: any = product.toObject();

      if (!isAdmin) {
        // Eliminar precios y totales si el usuario no es admin
        delete sanitizedProduct.price;
        delete sanitizedProduct.sale_price;
      }

      // Enviar la respuesta con los datos sanitizados
      res.status(200).json(sanitizedProduct);
    } catch (error) {
      res.status(500).json({ message: "Error al obtener producto", error });
    }
  }
);

router.put(
  "/:id",
  authMiddleware,
  authorizeRoles(["admin"]),
  async (req: Request, res: Response) => {
    const productId = req.params.id;

    const editableFields: string[] = [
      "code",
      "name",
      "description",
      "price",
      "sale_price",
    ];

    // Crear un objeto con los campos que vienen en el cuerpo de la solicitud y son editables
    const updateData: Partial<Record<string, string>> = {};
    editableFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        updateData[field] = req.body[field];
      }
    });

    try {
      const updatedProduct = await ProductModel.findByIdAndUpdate(
        productId,
        { $set: updateData },
        { new: true, runValidators: true }
      );

      if (!updatedProduct) {
        return res.status(404).json({ message: "Producto no encontrado" });
      }

      res.json({
        message: "Producto actualizado correctamente",
        data: updatedProduct,
      });
    } catch (error) {
      res
        .status(500)
        .json({ message: "Error al actualizar datos de producto", error });
    }
  }
);
// Ruta para eliminar producto
router.delete(
  "/:id",
  authMiddleware,
  authorizeRoles(["admin"]),
  async (req: Request, res: Response) => {
    const productId = req.params.id;

    try {
      // Buscar producto por su ID
      const product = await ProductModel.findOne({
        _id: productId,
        deleted: false,
      });

      if (!product) {
        return res
          .status(404)
          .json({ message: "Producto no encontrado o ya eliminado" });
      }

      // Marcar el producto como eliminado (cambiar `deleted` a `true`)
      product.deleted = true;
      await product.save();

      res.json({ message: "Producto eliminado correctamente" });
    } catch (error) {
      res.status(500).json({
        message: "Ocurrió un error al intentar eliminar el producto",
        error,
      });
    }
  }
);
export default router;
