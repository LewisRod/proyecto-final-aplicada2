import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

import prisma from "../db.js";

const datosUsuario = {
  id: true,
  nombre: true,
  email: true,
  rol: true,
  telefono: true,
  avatarUrl: true,
  createdAt: true,
};

// Hash de una clave aleatoria; solo sirve para que el login tarde lo mismo
// cuando el correo no existe o la cuenta no tiene contraseña.
const HASH_RELLENO = bcrypt.hashSync(`relleno-${Math.random()}`, 10);

export const generarToken = (usuario) =>
  jwt.sign(
    { id: usuario.id, email: usuario.email, rol: usuario.rol },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "7d" },
  );

export const registrar = async (req, res) => {
  try {
    const { nombre, email, password } = req.body;

    const existe = await prisma.usuario.findUnique({ where: { email } });

    if (existe) {
      return res
        .status(409)
        .json({ error: "Ya existe un usuario con este email" });
    }

    const hash = await bcrypt.hash(password, 10);

    const usuario = await prisma.usuario.create({
      data: { nombre, email, password: hash },
      select: datosUsuario,
    });

    res.status(201).json({
      usuario,
      token: generarToken(usuario),
    });
  } catch (error) {
    // Otro registro con el mismo email ganó la carrera tras el findUnique.
    if (error.code === "P2002") {
      return res
        .status(409)
        .json({ error: "Ya existe un usuario con este email" });
    }

    console.error(`\nError al realizar registro: `, error);
    res.status(500).json({ error: `Error al realizar registro` });
  }
};




export const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const usuario = await prisma.usuario.findUnique({
      where: { email },
      select: { ...datosUsuario, password: true },
    });

    // Si no existe o solo entra con Google (sin contraseña), se compara igual
    // contra un hash de relleno: misma respuesta y mismo tiempo, para no
    // revelar qué correos están registrados.
    const hash = usuario?.password ?? HASH_RELLENO;
    const valido = (await bcrypt.compare(password, hash)) && Boolean(usuario?.password);

    if (!usuario || !valido) {
      return res.status(401).json({ error: "Credenciales inválidas" });
    }

    const { password: _, ...usuarioSinPassword } = usuario;

    res.json({ token: generarToken(usuario), usuario: usuarioSinPassword });
  } catch (error) {
    console.error(`\nError al realizar login: ${error}`);
    res.status(500).json({ error: `Error al realizar login` });
  }
};

export const getSession = async (req, res) => {
  try {
    const encontrado = await prisma.usuario.findUnique({
      where: { id: req.usuario.id },
      select: { ...datosUsuario, password: true, googleId: true },
    });

    if (!encontrado) {
      return res.status(401).json({ error: "El usuario ya no existe" });
    }

    // Formas de entrar, sin exponer el hash ni el id de Google: el frontend
    // decide si muestra "Crear contraseña" o "Cambiar contraseña".
    const { password, googleId, ...usuario } = encontrado;
    res.json({
      usuario: { ...usuario, tienePassword: Boolean(password), googleVinculado: Boolean(googleId) },
    });
  } catch (error) {
    console.error(`\nError al obtener la sesion: ${error}`);
    res.status(500).json({ error: `Error al obtener la sesion` });
  }
};
