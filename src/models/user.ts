import { model, Schema, Document, Types } from "mongoose";
import mongoose from "mongoose";

interface IUser extends Document {
  email?: string;
  password?: string;
  login_methods: string[];
  code?: string;
  status: 'activated' | 'deactivated';
  person_id: Types.ObjectId;      // Cambiado a ObjectId para referencia a Person
  created_by?: Types.ObjectId;     // ID del usuario que crea el registro
  updated_by?: Types.ObjectId;     // ID del usuario que actualiza el registro
}

const UserSchema = new Schema(
  {
    person_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Person",
      required: true,
      unique: true,
    },
    email: {
      type: String,
      unique: true,
      match: [
        /^\S+@\S+\.\S+$/,
        "Por favor introduce un correo electrónico válido.",
      ],
    },
    password: {
      type: String,
    },
    login_methods: {
      type: [String],
      required: true,
    },
    code: {
      type: String,
      match: [/^\d{6}$/, "El código debe ser un string de 6 dígitos numéricos."],
    },
    status: {
      type: String,
      enum: ['activated', 'deactivated'],
      default: 'activated',
    },
    created_by: {
      type: Schema.Types.ObjectId,
      ref: 'User',  // Referencia a la colección de usuarios
      required: false,
    },
    updated_by: {
      type: Schema.Types.ObjectId,
      ref: 'User',  // Referencia a la colección de usuarios
      required: false,
    },
  },
  {
    timestamps: true,      // Agrega createdAt y updatedAt automáticamente
    versionKey: false,     // Desactiva el campo __v
  }
);

// Conversión explícita a `unknown` si es necesario
const UserModel = model<IUser>("User", UserSchema) as unknown as typeof model;

export { UserModel, IUser };
