import { Schema, model, Types, Document } from "mongoose";

interface IInventoryMovement extends Document {
  product_id: Types.ObjectId; // Referencia al producto
  type: "entry" | "exit"; // Tipo de movimiento
  quantity: number; // Cantidad de unidades
  current_stock: number; // Cantidad de unidades
  reason?: string; // Descripción del motivo del movimiento
  admission_id?: Types.ObjectId; // Opcional: referencia a una admisión de paciente
  created_by: Types.ObjectId; // Quién registró el movimiento
  order_id?: Types.ObjectId; // New field: Reference to an order
}

const InventoryMovementSchema = new Schema<IInventoryMovement>(
  {
    product_id: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    type: {
      type: String,
      enum: ["entry", "exit"],
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: [1, "La cantidad debe ser al menos 1."],
    },
    current_stock: {
      type: Number,
      required: true,
      min: [0, "La cantidad debe ser al menos 1."],
    },
    reason: {
      type: String,
      default: "",
    },
    admission_id: {
      type: Schema.Types.ObjectId,
      ref: "Admission", // Referencia a la admisión de paciente
      required: false,
    },
    created_by: {
      type: Schema.Types.ObjectId,
      ref: "Person",
      required: true,
    },
    order_id: { type: Schema.Types.ObjectId, ref: "Order" }, // New field
  },
  {
    timestamps: true, // Agrega createdAt y updatedAt automáticamente
    versionKey: false, // Desactiva __v
  }
);



const InventoryMovementModel = model<IInventoryMovement>(
  "Inventory",
  InventoryMovementSchema
);

export { InventoryMovementModel, IInventoryMovement };
