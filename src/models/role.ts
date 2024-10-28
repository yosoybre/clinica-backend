import { model, Schema, Document } from "mongoose";


interface IRole extends Document {
  slug: string;
  name: string;
  deleted?: boolean;
}
const RoleSchema = new Schema({
    slug: {
        type: String,  
        required: true  
      },
  name: {
    type: String,
    required: true,
    match: [
      /^[A-Za-zÁÉÍÓÚáéíóúÜüÑñ\s]+$/,
      "El nombre debe contener solo letras.",
    ],
    trim: true,
  },
  deleted: {
    type: Boolean,
    default: false,
  },
},
{
  timestamps: true,      // Agrega createdAt y updatedAt
  versionKey: false,      // Desactiva __v
});
  


const RoleModel = model<IRole>("Role", RoleSchema);

export { RoleModel, IRole };
