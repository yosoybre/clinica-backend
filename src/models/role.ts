import { model, Schema, Document } from "mongoose";


interface IRole extends Document {
  slug: string;
  name: string;
}
const RoleSchema = new Schema({
    slug: {
        type: String,  
        required: true  
      },
  name: {
    type: String,
    required: true,
    match: [/^[A-Za-z\s]+$/, 'El nombre debe contener sólo letras.'],
  },
  
  
});

const RoleModel = model<IRole>("Role", RoleSchema);

export { RoleModel, IRole };
