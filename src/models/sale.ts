import { model, Schema, Document, Types } from "mongoose";

interface IProductOrAnalysis {
  product_id?: Types.ObjectId;
  analysis_id?: Types.ObjectId;
  name: string; // Nombre del producto o análisis
  description?: string; // Descripción opcional
  quantity: number; // Cantidad
  unit_price: number; // Precio unitario
  total: number; // Total (cantidad * precio unitario)
}

interface IPaymentMethod {
  method: "cash" | "debit_card" | "credit_card" | "transfer";
  amount: number; // Monto correspondiente a este método de pago
}

interface ISale extends Document {
  admission_id: Schema.Types.ObjectId; // ID de la admisión relacionada
  total_amount: number; // Monto total de la venta
  payment_methods: IPaymentMethod[]; // Métodos de pago utilizados
  items: IProductOrAnalysis[]; // Lista de productos/análisis
  createdAt?: string;
}

const ProductOrAnalysisSchema = new Schema<IProductOrAnalysis>({
  product_id: {
    type: Schema.Types.ObjectId,
    ref: "Product",
    required: false
  },
  analysis_id: {
    type: Schema.Types.ObjectId,
    ref: "LabAnalysis",
    required: false
  },
  name: {
    type: String,
    required: true,
    trim: true,
  },
  description: {
    type: String,
    trim: true,
  },
  quantity: {
    type: Number,
    required: true,
    min: [1, "La cantidad debe ser al menos 1"],
  },
  unit_price: {
    type: Number,
    required: true,
    min: [0, "El precio unitario debe ser positivo"],
  },
  total: {
    type: Number,
    required: true,
    min: [0, "El total debe ser positivo"],
  },
});

const PaymentMethodSchema = new Schema<IPaymentMethod>({
  method: {
    type: String,
    enum: ["cash", "debit_card", "credit_card", "transfer"],
    required: true,
  },
  amount: {
    type: Number,
    required: true,
    min: [0, "El monto debe ser positivo"],
  },
});

const SaleSchema = new Schema<ISale>(
  {
    admission_id: {
      type: Schema.Types.ObjectId,
      ref: "Admission",
      required: true,
    },
    total_amount: {
      type: Number,
      required: true,
      min: [0, "El monto total debe ser positivo"],
    },
    payment_methods: {
      type: [PaymentMethodSchema],
      required: true,
      validate: {
        validator: (value: IPaymentMethod[]) => value.length > 0,
        message: "Debe haber al menos un método de pago.",
      },
    },
    items: {
      type: [ProductOrAnalysisSchema],
      required: true,
      validate: {
        validator: (value: IProductOrAnalysis[]) => value.length > 0,
        message: "Debe haber al menos un producto o análisis.",
      },
    },
  },
  {
    timestamps: true, // Agrega createdAt y updatedAt automáticamente
    versionKey: false,
  }
);

const SaleModel = model<ISale>("Sale", SaleSchema);

export { SaleModel, ISale, IPaymentMethod, IProductOrAnalysis };
