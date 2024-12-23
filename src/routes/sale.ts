import { Router, Request, Response } from "express";
import { OrderModel } from "../models/order";
import { AdmissionModel } from "../models/admission";
import { IPaymentMethod, IProductOrAnalysis, SaleModel } from "../models/sale";
import { getTotalByAdmissionId } from "./order";
import authMiddleware from "../middlewares/authorize-token";
import authorizeRoles from "../middlewares/authorize-roles";
import PDFDocument from "pdfkit";
import ExcelJS from "exceljs";
import fs from "fs";
// Crear una instancia del router de Express
const router = Router();

type PayMeth = "cash" | "debit_card" | "credit_card" | "transfer";

// Tipos para los métodos de pago
interface PaymentMethod {
  method: PayMeth;
  amount: number;
}

router.post(
  "/",
  authMiddleware,
  authorizeRoles(["admin", 'cashier']),
  async (req: Request, res: Response) => {
    const {
      admissionId,
      paymentMethods,
    }: { admissionId: string; paymentMethods: IPaymentMethod[] } = req.body;

    try {
      // Verificar que la admisión exista
      const admission = await AdmissionModel.findById(admissionId);
      if (!admission) {
        return res.status(404).json({ message: "Admisión no encontrada" });
      }

      if (
        admission.status !== "finished" ||
        admission.payment_status === "paid"
      ) {
        return res
          .status(404)
          .json({ message: "La admisión debe estar finalizada" });
      }

      // Obtener las órdenes asociadas a la admisión
      const orders = await OrderModel.find({ admission_id: admissionId, status: 'completed' })
        .populate("products.product_id", "name description") // Poblamos los productos
        .populate("analysis.analysis_id", "name description"); // Poblamos los análisis

      // Crear un Map para agrupar los productos y análisis
      const itemsMap = new Map<string, IProductOrAnalysis>();

      // Iterar sobre las órdenes para procesar productos y análisis
      orders.forEach((order) => {
        // Procesar los productos
        order.products.forEach((product) => {
          const key = `product-${product.product_id.toString()}`; // Clave basada en `product_id`
          if (itemsMap.has(key)) {
            const existingItem = itemsMap.get(key)!;
            existingItem.quantity += product.quantity;
            existingItem.total += product.total;
          } else {
            itemsMap.set(key, {
              product_id: product.product_id,
              name: (product.product_id as any).name || "", // Acceder al nombre del producto después de poblarlo
              description: (product.product_id as any).description || "",
              quantity: product.quantity,
              unit_price: product.price,
              total: product.total,
            });
          }
        });

        // Procesar los análisis
        order.analysis.forEach((analysis) => {
          const key = `analysis-${analysis.analysis_id.toString()}`; // Clave basada en `analysis_id`
          if (itemsMap.has(key)) {
            const existingItem = itemsMap.get(key)!;
            existingItem.quantity += 1; // Solo hay un análisis por cada item
            existingItem.total += analysis.price; // El precio total es solo el precio del análisis
          } else {
            itemsMap.set(key, {
              analysis_id: analysis.analysis_id,
              name: (analysis.analysis_id as any).name || "", // Nombre del análisis
              description: (analysis.analysis_id as any).description || "",
              quantity: 1,
              unit_price: analysis.price,
              total: analysis.price,
            });
          }
        });
      });

      // Convertir el Map a un array
      const items = Array.from(itemsMap.values());

      // Calcular el monto total a partir de los items agrupados
      const totalAmount = await getTotalByAdmissionId(admissionId);

      // Verificar que los métodos de pago coincidan con el total
      const paymentTotal = paymentMethods.reduce(
        (sum, payment) => sum + payment.amount,
        0
      );

      if (paymentTotal !== totalAmount) {
        return res.status(400).json({
          message: `El total de los métodos de pago no coincide con el monto total. El monto total debe ser $${totalAmount.toLocaleString()}`,
        });
      }

      // Crear la venta
      const sale = new SaleModel({
        admission_id: admissionId,
        total_amount: totalAmount,
        payment_methods: paymentMethods,
        items,
        createdAt: new Date(),
      });

      await sale.save();

      for (const order of orders) {
        order.payment_status = "paid";
        await order.save();
      }

      admission.payment_status = "paid";
      await admission.save();


      res.status(201).json({
        message: "Venta/Cobro generado exitosamente",
        data: sale,
      });
    } catch (error) {
      res.status(500).json({ message: (error as Error).message });
    }
  }
);

// Obtener el checkout (detalle de productos y análisis) de una admisión
router.get(
  "/checkout/:admissionId",
  authMiddleware,
  authorizeRoles(["admin", 'cashier']),
  async (req: Request, res: Response) => {
    const { admissionId } = req.params;

    try {
      // Verificar que la admisión exista
      const admission = await AdmissionModel.findById(admissionId);
      if (!admission) {
        return res.status(404).json({ message: "Admisión no encontrada" });
      }

      if (admission.status !== "finished") {
        return res
          .status(404)
          .json({ message: "La admisión debe estar finalizada" });
      }

      // Obtener las órdenes asociadas a la admisión
      const orders = await OrderModel.find({ admission_id: admissionId })
        .populate("products.product_id", "name description") // Poblamos los productos
        .populate("analysis.analysis_id", "name description"); // Poblamos los análisis

      // Crear un Map para agrupar los productos y análisis
      const itemsMap = new Map<string, IProductOrAnalysis>();

      // Iterar sobre las órdenes para procesar productos y análisis
      orders.forEach((order) => {
        // Procesar los productos
        order.products.forEach((product) => {
          const key = `product-${product.product_id.toString()}`; // Clave basada en `product_id`
          if (itemsMap.has(key)) {
            const existingItem = itemsMap.get(key)!;
            existingItem.quantity += product.quantity;
            existingItem.total += product.total;
          } else {
            itemsMap.set(key, {
              product_id: product.product_id,
              name: (product.product_id as any).name || "", // Acceder al nombre del producto después de poblarlo
              description: (product.product_id as any).description || "",
              quantity: product.quantity,
              unit_price: product.price,
              total: product.total,
            });
          }
        });

        // Procesar los análisis
        order.analysis.forEach((analysis) => {
          const key = `analysis-${analysis.analysis_id.toString()}`; // Clave basada en `analysis_id`
          if (itemsMap.has(key)) {
            const existingItem = itemsMap.get(key)!;
            existingItem.quantity += 1; // Solo hay un análisis por cada item
            existingItem.total += analysis.price; // El precio total es solo el precio del análisis
          } else {
            itemsMap.set(key, {
              analysis_id: analysis.analysis_id,
              name: (analysis.analysis_id as any).name || "", // Nombre del análisis
              description: (analysis.analysis_id as any).description || "",
              quantity: 1,
              unit_price: analysis.price,
              total: analysis.price,
            });
          }
        });
      });

      // Convertir el Map a un array
      const items = Array.from(itemsMap.values());

      // Calcular el monto total a partir de los items agrupados (opcional, si lo necesitas en el checkout)
      const totalAmount = await getTotalByAdmissionId(admissionId);

      // Retornar los detalles del checkout con los elementos y el total calculado
      res.status(200).json({ items, totalAmount });
    } catch (error) {
      res.status(500).json({ message: (error as Error).message });
    }
  }
);

router.get(
  "/:saleId",
  authMiddleware,
  authorizeRoles(["admin", "cashier"]),
  async (req: Request, res: Response) => {
    try {
      const { saleId } = req.params; // Obtener el ID de la venta desde los parámetros de la URL

      // Buscar la venta por ID con los populate
      const sale = await SaleModel.findById(saleId)
        .populate({
          path: "admission_id",
          populate: {
            path: "patient_id",
            select: "full_name", // Poblar solo el nombre completo
          },
        })
        .populate({
          path: "admission_id",
          populate: {
            path: "doctor_id",
            select: "full_name", // Poblar solo el nombre del doctor
          },
        })
        .populate({
          path: "admission_id",
          populate: {
            path: "room_id",
            select: "number", // Poblar solo el número de habitación
          },
        });

      // Validar si la venta existe
      if (!sale) {
        return res.status(404).json({ message: "Venta no encontrada" });
      }

      // Retornar la venta encontrada con los detalles poblados
      return res.json(sale);
    } catch (error) {
      return res
        .status(500)
        .json({ message: "Error al obtener la venta", error });
    }
  }
);

// Obtener todas las ventas con soporte para paginación, filtrado y ordenamiento
router.get(
  "/",
  authMiddleware,
  authorizeRoles(["admin", "cashier",]),
  async (req: Request, res: Response) => {
    try {
      const {
        page = "1", // Página actual, por defecto la 1
        limit = "10", // Número de resultados por página, por defecto 10
        sortBy, // Campo para ordenar los resultados
        order = "asc", // Orden de clasificación, por defecto ascendente
        filters = "{}", // Filtros en formato JSON
        search = "", // Búsqueda parcial por full_name
      } = req.query;

      // Convertir los valores de página y límite a números
      const pageNumber = parseInt(page as string, 10);
      const limitNumber = parseInt(limit as string, 10);

      // Construir el objeto de filtro a partir de la cadena JSON recibida
      const query = JSON.parse(filters as string);

      // Construir el objeto de ordenamiento
      const sort: any = {};
      if (sortBy) {
        sort[sortBy as string] = order === "desc" ? -1 : 1; // -1 para descendente, 1 para ascendente
      }

      // Obtener las ventas con los filtros y búsqueda
      const sales = await SaleModel.find(query)
        .populate({
          path: "admission_id",
          populate: {
            path: "patient_id",
            select: "full_name",
            match: search
              ? { full_name: { $regex: new RegExp(search as string, "i") } }
              : {}, // Filtro condicional
          },
        })
        .sort(sort) // Aplicar el ordenamiento
        .skip((pageNumber - 1) * limitNumber) // Saltar los resultados de las páginas anteriores
        .limit(limitNumber) // Limitar los resultados a `limitNumber`
        .exec();

      // Filtrar ventas donde no haya coincidencia en el populate
      const filteredSales = sales.filter(
        //@ts-ignore
        (sale) => sale.admission_id?.patient_id
      );

      // Calcular el total de elementos después del filtro
      const total = filteredSales.length;
      const totalPages = Math.ceil(total / limitNumber); // Calcular el total de páginas

      // Retornar la respuesta con los datos de las ventas y la información de paginación
      return res.json({
        total_items: total,
        total_pages: totalPages,
        current_page: pageNumber,
        data: filteredSales,
      });
    } catch (error) {
      return res
        .status(500)
        .json({ message: "Error al obtener ventas", error });
    }
  }
);

// Endpoint para generar PDF o Excel

router.get(
  "/:saleId/generate-report",
  authMiddleware,
  authorizeRoles(["admin", 'cashier']),
  async (req: Request, res: Response) => {
    const { saleId } = req.params;
    const { format = "pdf" } = req.query;

    try {
      // Buscar la venta en la base de datos e incluir paciente
      const sale = await SaleModel.findById(saleId)
        .populate("items.product_id", "name description") // Poblamos solo productos
        .populate("items.analysis_id", "name description"); // Poblamos solo análisis

      if (!sale) {
        return res.status(404).json({ message: "Cobro no encontrado" });
      }

      // Datos del negocio y logo (puedes obtenerlos de tu base de datos si es necesario)
      const businessName = "Clínica San Martín"; // Cambia esto por tu variable real
      const logoPath = "/path/to/logo.png"; // Ruta del logo

      const admission = await AdmissionModel.findById(sale.admission_id)
        .populate({
          path: "patient_id",
          select: "full_name",
        })
        .exec();

      // Generar PDF
      if (format === "pdf") {
        const doc = new PDFDocument();

        // Establecer cabeceras para la respuesta
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader(
          "Content-Disposition",
          `attachment; filename=sale-${saleId}.pdf`
        );

        // Iniciar el flujo de salida del PDF
        doc.pipe(res);

        // Insertar el logo
        //doc.image(logoPath, 50, 50, { width: 100 }); // Puedes ajustar las coordenadas y el tamaño

        // Título del documento
        doc.fontSize(18).text(`Ticket de cobro`, { align: "center" });

        // Datos del negocio
        doc.fontSize(12).text(businessName, { align: "center" });
        doc.moveDown();

        // Nombre del paciente
        // @ts-ignore
        const patientName = admission?.patient_id.full_name;
        doc.fontSize(14).text(`Paciente: ${patientName}`);

        // Fecha y métodos de pago
        // @ts-ignore

        const date = sale.createdAt.toLocaleDateString();
        const paymentMethodsCatalog = {
          cash: "Efectivo",
          debit_card: "Tarjeta de débito",
          credit_card: "Tarjeta de crédito",
          transfer: "Transferencia",
        };

        doc.moveDown().fontSize(14).text(`Fecha de cobro: ${date}`);
        doc.text(
          `Monto total: $${sale.total_amount.toLocaleString("en", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}`
        );

        doc.moveDown();

        doc.text(`Métodos de pago:`);

        sale.payment_methods.forEach((method, index) => {
          doc.text(
            `  ${index + 1}. ${
              paymentMethodsCatalog[method.method]
            }: $${method.amount.toLocaleString("en", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}`
          );
        });
        doc.moveDown();

        // Agregar tabla de Items
        //doc.moveDown().fontSize(14).text("Desgloce:");

        doc.moveDown();

        const tableTop = doc.y;

        // Crear encabezados de la tabla
        doc.fontSize(11).text("Cantidad", 50, tableTop);
        doc.text("Producto", 150, tableTop);
        doc.text("Precio Unitario", 300, tableTop);
        doc.text("Subtotal", 450, tableTop);

        let currentY = tableTop + 20;

        // Agregar datos de los items
        let total = 0; // Total acumulado
        sale.items.forEach((item, index) => {
          const quantity = item.quantity;
          const name = item.product_id ? item.name : item.name;
          const unitPrice = item.unit_price.toLocaleString("en-US", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          });
          const subtotal = item.total.toLocaleString("en-US", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          });

          doc.text(quantity.toString(), 50, currentY);
          doc.text(name, 150, currentY);
          doc.text(`$${unitPrice}`, 300, currentY);
          doc.text(`$${subtotal}`, 450, currentY);

          currentY += 20;

          total += item.total; // Acumular el total
        });

        // Total al final de la tabla
        doc
          .moveDown()
          .fontSize(14)
          .text(
            "Total: $" +
              total.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })
          );

        // Finalizar el documento PDF
        doc.end();
      } else if (format === "excel") {
        // Generar Excel (puedes agregar la lógica del Excel aquí si es necesario)
        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet("Sale Report");

        // Agregar cabeceras
        worksheet.columns = [
          { header: "Item", key: "item", width: 30 },
          { header: "Description", key: "description", width: 50 },
          { header: "Quantity", key: "quantity", width: 10 },
          { header: "Unit Price", key: "unit_price", width: 15 },
          { header: "Total", key: "total", width: 15 },
        ];

        // Agregar datos de los items
        sale.items.forEach((item, index) => {
          const itemData = {
            item: item.product_id
              ? `Product: ${item.name}`
              : `Analysis: ${item.name}`,
            description: item.product_id ? item.description : item.description,
            quantity: item.quantity,
            unit_price: item.unit_price,
            total: item.total,
          };

          worksheet.addRow(itemData);
        });

        // Especificar el nombre del archivo
        res.setHeader(
          "Content-Type",
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        );
        res.setHeader(
          "Content-Disposition",
          `attachment; filename=sale-${saleId}.xlsx`
        );

        // Enviar el archivo Excel
        await workbook.xlsx.write(res);
        res.end();
      } else {
        return res
          .status(400)
          .json({ message: "Invalid format. Please choose 'pdf' or 'excel'" });
      }
    } catch (error) {
      console.error(error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }
);

// Exportar el router
export default router;
