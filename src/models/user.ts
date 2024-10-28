import { model, Schema, Document } from "mongoose";
import mongoose from "mongoose";

interface IUser extends Document {
  email?: string;
  password?: string;
  login_methods: string[];
  code?: string;
  status: 'activated' | 'deactivated'
  person_id: string;
}

const UserSchema = new Schema({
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
    default: 'activated',
},
},
{
  timestamps: true,      
  versionKey: false,     
});


const UserModel = model<IUser>("User", UserSchema);

export { UserModel, IUser };
