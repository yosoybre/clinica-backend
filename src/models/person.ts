import { model, Schema, Document } from "mongoose";

interface IPerson extends Document {
  name: string;
  last_name: string;
  second_last_name?: string;
  date_of_birth: string;
  roles: string[];
  full_name: string;  
  deleted?: boolean;
  gender?: string;
}

const PersonSchema = new Schema({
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
    type: Date,
    required: true,
  },
  roles: {
    type: [String],
    required: true,
  },
  full_name: {  // Añadir el campo full_name
    type: String,
    required: true,
  },
  deleted: {
    type: Boolean,
    default: false,
  },
  gender: { 
    type: String, 
    required: false 
  },
},
{
  timestamps: true,      // Agrega createdAt y updatedAt
  versionKey: false,      // Desactiva __v
});

const PersonModel = model<IPerson>("Person", PersonSchema);

export { PersonModel, IPerson };
