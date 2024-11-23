import { model, Schema, Document, Types } from "mongoose";
import mongoose from "mongoose";

interface IProduct extends Document {
  code?: string;
  name: string;
  description?: string;
  price: number;
  sale_price: number;
  stock: number;
  deleted?: boolean; 
}

const ProductSchema = new Schema<IProduct>(
  {
    code: {
      type: String,
      required: false,
      trim: true,
    },
    name: {
        type: String,
        required: true,
        trim: true
    },
    description: {
        type: String,
        required: false,
        trim: true
    },
    price: {
        type: Number,
        required: true,
    },
    sale_price: {
        type: Number,
        required: true
    },
    stock: {
        type: Number,
        required: true,
    },
    deleted: {
      type: Boolean,
      default: false, // Por defecto, no está eliminado
    },
  },
  {
    timestamps: true, // Agrega createdAt y updatedAt
    versionKey: false, // Desactiva __v
  }
);

const ProductModel = model<IProduct>("Product", ProductSchema);

export { ProductModel, IProduct };
