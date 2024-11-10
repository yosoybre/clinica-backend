import { model, Schema, Document, Types } from "mongoose";

interface IPerson extends Document {
  name: string;
  last_name: string;
  second_last_name?: string;
  date_of_birth: Date;  // Cambiado a Date, para que sea compatible con el tipo de Mongoose
  roles: string[];
  full_name: string;
  deleted?: boolean;
  gender?: string;
  created_by?: Types.ObjectId;  // Usando ObjectId si es un identificador de usuario
  updated_by?: Types.ObjectId;  // Lo mismo aquí
}

const PersonSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      match: [
        /^[A-Za-zÁÉÍÓÚáéíóúÜüÑñ\s]+$/,
        "El nombre debe contener solo letras.",
      ],
    },
    last_name: {
      type: String,
      required: true,
      trim: true,
      match: [
        /^[A-Za-zÁÉÍÓÚáéíóúÜüÑñ\s]+$/,
        "El apellido debe contener solo letras.",
      ],
    },
    second_last_name: {
      type: String,
      required: false,
      trim: true,
      match: [
        /^[A-Za-zÁÉÍÓÚáéíóúÜüÑñ\s]+$/,
        "El segundo apellido debe contener solo letras.",
      ],
    },
    date_of_birth: {
      type: Date,  // Mongoose manejará este campo como una instancia de Date
      required: true,
    },
    roles: {
      type: [String],
      required: true,
    },
    full_name: {
      type: String,
      required: true,
    },
    deleted: {
      type: Boolean,
      default: false,
    },
    gender: {
      type: String,
      required: false,
    },
    created_by: {
      type: Schema.Types.ObjectId, 
      ref: 'Person', 
      required: false,
    },
    updated_by: {
      type: Schema.Types.ObjectId, // Igualmente, ObjectId para el usuario que actualiza
      ref: 'Person', // Si es una referencia a la colección de usuarios
      required: false,
    },
  },
  {
    timestamps: true, // Agrega createdAt y updatedAt automáticamente
    versionKey: false, // Desactiva __v
  }
);

// Middleware para actualizar `updated_by` cuando el documento se actualiza
PersonSchema.pre('save', function (next) {
  const person = this as IPerson;
  if (person.isModified()) {
    // Aquí deberías poner el código para establecer el usuario actual
    // Ejemplo:
    // person.updated_by = usuarioActualID;  // Asigna el ID del usuario actual
  }
  next();
});

const PersonModel = model<IPerson>("Person", PersonSchema);

export { PersonModel, IPerson };
