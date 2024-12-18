import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import * as dotenv from "dotenv";
import { IUser, UserModel } from "../models/user";
import { PersonModel } from "../models/person";
import authMiddleware from "../middlewares/authorize-token";
import authorizeRoles from "../middlewares/authorize-roles";

dotenv.config();
const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET;

// Registro
router.post(
  "/register",
  authMiddleware,
  authorizeRoles(["admin"]),
  async (req, res) => {
    const { person_id, login_methods } = req.body;

    try {
      const { data, status, message } = await checkLoginMethodsOnRegister(
        req.body
      );

      if (!status) {
        return res.status(401).json({
          message,
        });
      }

      const person = await PersonModel.findOne({
        _id: person_id,
        $or: [{ deleted: { $exists: false } }, { deleted: false }],
      });

      if (!person) {
        return res.status(401).json({
          message:
            "No es posible registrar al usuario porque la persona no existe",
        });
      }

      let userExists;

      if (data.email) {
        userExists = await UserModel.findOne({ email: data.email });
      }

      if (!userExists && data.code) {
        userExists = await UserModel.findOne({ code: data.code });
      }

      if (userExists) {
        return res
          .status(500)
          .json({ message: "Ya existe un usuario con esas credenciales" });
      }

      const user = new UserModel({
        person_id,
        login_methods,
        ...data,
      });
      await user.save();

      await PersonModel.findByIdAndUpdate(person_id, {
        $addToSet: { roles: "user" },
      });

      res.status(201).json({ message: "Usuario registrado" });
    } catch (error) {
      console.log(error);
      res.status(500).json({ message: "Error en el registro", error });
    }
  }
);

// Inicio de sesión
router.post("/login", async (req, res) => {
  const { email, password, code, method } = req.body;

  try {
    let user;

    if (method === "code") {
      user = await UserModel.findOne({ code, status: "activated" });

      if (!user || !user.login_methods.includes("code")) {
        return res.status(401).json({ message: "Usuario no autorizado" });
      }
    } else if (method === "credentials") {
      user = await UserModel.findOne({ email, status: "activated" });
      if (!user || !user.login_methods.includes("credentials")) {
        return res.status(401).json({ message: "Usuario no autorizado" });
      }

      const isMatch = await bcrypt.compare(password, user.password as string);
      if (!isMatch) {
        return res.status(401).json({ message: "Usuario no autorizado" });
      }
    } else {
      return res.status(401).json({ message: "Usuario no autorizado" });
    }

    const person = await PersonModel.findById(user.person_id);

    if (!person) {
      return res.status(401).json({ message: "Usuario no autorizado" });
    }

    const token = jwt.sign(
      {
        user: { _id: user._id },
        person: {
          name: person.name,
          last_name: person.last_name,
          second_last_name: person.second_last_name,
          roles: person.roles,
          _id: person._id
        },
      },
      JWT_SECRET as string
    );
    res.json({ token });
  } catch (error) {
    res.status(500).json({ message: "Error en el inicio de sesión" });
  }
});

router.get("/profile", authMiddleware, async (req, res) => {
  try {
    // @ts-ignore
    const userId = req.user._id; // Obtenemos el ID del usuario desde el middleware

    // Buscar el usuario por ID y excluir los campos `password` y `code`
    const user = await UserModel.findById(userId).select("-password -code");
    if (!user) {
      return res.status(404).json({ message: "Usuario no encontrado" });
    }

    // Buscar la persona asociada al usuario
    const person = await PersonModel.findById(user.person_id);
    if (!person) {
      return res.status(404).json({ message: "Persona no encontrada" });
    }

    // Responder con el objeto en el formato solicitado
    res.json({
      person: person,
      user: user,
    });
  } catch (error) {
    res.status(500).json({ message: "Error al obtener el perfil", error });
  }
});

const checkLoginMethodsOnRegister = async ({
  login_methods,
  email,
  password,
  code,
}: IUser): Promise<{ status: boolean; message?: string; data?: any }> => {
  if (!login_methods?.length) {
    return Promise.resolve({
      status: false,
      message: "Es necesario indicar los métodos de inicio de sesión",
    });
  }

  let data = {};

  if (login_methods.includes("credentials")) {
    if (!email || !password) {
      return Promise.resolve({
        status: false,
        message:
          "Para hacer inicio de sesión mediante email y contraseña es necesario indicar estos campos.",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    data = { ...data, password: hashedPassword, email };
  }

  if (login_methods.includes("code")) {
    if (!code) {
      return Promise.resolve({
        status: false,
        message:
          "Para hacer inicio de sesión mediante código es necesario indicar este campo.",
      });
    }

    if (!/^\d{6}$/.test(code)) {
      return Promise.resolve({
        status: false,
        message: "El código debe contener exactamente 6 dígitos.",
      });
    }

    const existingUser = await UserModel.findOne({ code });
    if (existingUser) {
      return Promise.resolve({
        status: false,
        message: "El código ya está en uso por otro usuario.",
      });
    }

    data = { ...data, code };
  }

  return Promise.resolve({ status: true, data });
};

router.post("/:personId/role", async (req, res) => {
  try {
    const { personId } = req.params;
    const { role } = req.body;

    // Verificar que se proporciona el rol
    if (!role) {
      return res.status(400).json({ message: "El rol es necesario." });
    }

    // Buscar el usuario por ID
    const person = await PersonModel.findById(personId);
    if (!person) {
      return res.status(404).json({ message: "Persona no encontrada." });
    }

    // Verificar si el rol ya existe en el array `login_methods`
    if (person.roles.includes(role)) {
      return res
        .status(400)
        .json({ message: "El rol ya existe en el usuario." });
    }

    // Agregar el rol al array `login_methods` y guardar los cambios
    person.roles.push(role);
    await person.save();

    return res.status(200).json({ message: "Rol agregado exitosamente." });
  } catch (error) {
    console.error(error);
    return res
      .status(500)
      .json({ message: "Error al agregar el rol al usuario." });
  }
});

router.put("/:personId/role", async (req, res) => {
  try {
    const { personId } = req.params;
    const { role } = req.body;

    // Verificar que se proporciona el rol
    if (!role) {
      return res.status(400).json({ message: "El rol es necesario." });
    }

    // Buscar el usuario por ID
    const person = await PersonModel.findById(personId);
    if (!person) {
      return res.status(404).json({ message: "Persona no encontrada." });
    }

    // Verificar si el rol existe en el array `login_methods`
    if (!person.roles.includes(role)) {
      return res
        .status(400)
        .json({ message: "El rol no existe en el usuario." });
    }

    // Eliminar el rol del array `login_methods` y guardar los cambios
    person.roles = person.roles.filter((r) => r !== role);
    await person.save();

    return res.status(200).json({ message: "Rol eliminado exitosamente." });
  } catch (error) {
    console.error(error);
    return res
      .status(500)
      .json({ message: "Error al eliminar el rol del usuario." });
  }
});

router.put(
  "/:userId/login-methods",
  authMiddleware,
  authorizeRoles(["admin"]),
  async (req, res) => {
    const { userId } = req.params;
    const { login_methods } = req.body;

    try {
      if (
        login_methods.includes("credentials") ||
        login_methods.includes("code")
      ) {
        await UserModel.findByIdAndUpdate(userId, {
          login_methods,
        });
        return res
          .status(201)
          .json({ message: "Métodos de acceso modificados exitosamente." });
      }

      res.status(304).json({ message: "Error al cambiar métodos de acceso" });
    } catch (error) {
      res
        .status(500)
        .json({ message: "Error al cambiar métodos de acceso", error });
    }
  }
);

router.put(
  "/:userId/password",
  authMiddleware,
  authorizeRoles(["admin"]),
  async (req, res) => {
    const { userId } = req.params;
    const { password } = req.body;

    try {
      const user = await UserModel.findById(userId);

      if (!user) {
        return res.status(404).json({ message: "El usuario no existe" });
      }

      const hashedPassword = await bcrypt.hash(password, 10);
      user.password = hashedPassword;

      await user.save();

      res.status(201).json({ message: "Contraseña cambiada exitosamente" });
    } catch (error) {
      res.status(500).json({ message: "Error en el registro", error });
    }
  }
);

router.put(
  "/:userId/code",
  authMiddleware,
  authorizeRoles(["admin"]),
  async (req, res) => {
    const { userId } = req.params;
    const { code } = req.body;

    try {
      const user = await UserModel.findById(userId);

      if (!user) {
        return res.status(404).json({ message: "El usuario no existe" });
      }

      const userExists = await UserModel.findOne({ code });

      if (userExists) {
        return res
          .status(404)
          .json({ message: "No se puede asignar este código" });
      }

      user.code = code;

      await user.save();

      res.status(201).json({ message: "Contraseña cambiada exitosamente" });
    } catch (error) {
      res.status(500).json({ message: "Error en el registro", error });
    }
  }
);

router.put(
  "/:userId/change-activation",
  authMiddleware,
  authorizeRoles(["admin"]),
  async (req, res) => {
    const { userId } = req.params;

    try {
      const user = await UserModel.findById(userId);

      if (!user) {
        return res.status(404).json({ message: "El usuario no existe" });
      }

      user.status = user.status === "activated" ? "deactivated" : "activated";

      await user.save();

      res
        .status(201)
        .json({
          message: "Estatus cambiado exitosamente",
          data: { _id: user._id, status: user.status },
        });
    } catch (error) {
      res.status(500).json({ message: "Error en el registro", error });
    }
  }
);

export default router;
