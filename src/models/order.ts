import { model, Schema, Types } from "mongoose";

interface IOrder extends Document {
  admission_id?: Types.ObjectId;
  products: {
    product_id: Types.ObjectId;
    quantity: number;
    price: number;
    total: number;
  }[];
  analysis: {
    analysis_id: Types.ObjectId;
    price: number;
  }[];
  status: "created" | "pending" | "completed" | "canceled";
  payment_status: 'paid' | 'unpaid';
  cancellation_reason?: string;
  total: number;
  created_by: Types.ObjectId;
  status_changed_by: Types.ObjectId;
  status_changed_at: Date;
  folio?: string;
}

const OrderSchema = new Schema<IOrder>(
  {
    admission_id: { type: Schema.Types.ObjectId, ref: "Admission" },
    products: [
      {
        product_id: {
          type: Schema.Types.ObjectId,
          ref: "Product",
          required: true,
        },
        quantity: {
          type: Number,
          required: true,
          min: [1, "Quantity must be at least 1."],
        },
        price: { type: Number, required: true },
        total: { type: Number, required: true },
      },
    ],
    analysis: [
      {
        analysis_id: {
          type: Schema.Types.ObjectId,
          ref: "LabAnalysis",
          required: true,
        },
        price: { type: Number, required: true },
      },
    ],
    status: {
      type: String,
      enum: ["created", "pending", "completed", "canceled"],
      default: "created",
    },
    payment_status: {
      type: String,
      enum: ["paid", "unpaid"],
      default: "unpaid",
    },
    cancellation_reason: { type: String },
    total: { type: Number, required: true },
    created_by: { type: Schema.Types.ObjectId, ref: "Person", required: true },
    status_changed_by: {
      type: Schema.Types.ObjectId,
      ref: "Person",
      required: false,
    },
    status_changed_at: {
      type: Date,
      required: false,
    },
    folio: {
      type: String,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

const OrderModel = model<IOrder>("Order", OrderSchema);

export { OrderModel, IOrder };
