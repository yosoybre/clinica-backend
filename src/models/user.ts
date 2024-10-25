import { model, Schema, Document } from "mongoose";
import mongoose from 'mongoose';


interface IUser extends Document {
  email: string;
  password: string;
  login_methods: string[];
}


const UserSchema = new Schema({
    person_id: {
        type: mongoose.Schema.Types.ObjectId,  
        ref: 'Person',  
        required: true  
      },
  email: {
    type: String,
    required: true,
    unique: true, 
  match: [/^\S+@\S+\.\S+$/, 'Por favor introduce un correo electrónico válido.'],
  },
  password: {
    type: String,
    required: true,
  },
  login_methods: {
    type: [String],
    required: true,
  },
  
  
});

const UserModel = model<IUser>("User", UserSchema);

export { UserModel, IUser };
