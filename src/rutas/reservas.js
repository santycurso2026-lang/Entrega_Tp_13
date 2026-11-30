// Router de Reservas

const express = require("express");
const {
  prepararAreaReservas,
  validarReserva,
} = require("../middleware/reservas");

function crearRouterReservas(controladorReservas) {
  const router = express.Router();

  // Middleware específico para el área de reservas
  router.use(prepararAreaReservas);

  // Rutas mapeadas a los métodos del controlador
  router.get("/", controladorReservas.listar);
  router.get("/nueva", controladorReservas.mostrarFormulario);
  router.get("/estado", controladorReservas.estado);

  // NUEVAS RUTAS DE EDICIÓN (TP 11)
  router.get("/:id/editar", controladorReservas.mostrarEdicion);
  router.post("/:id/editar", controladorReservas.guardarEdicion);

  router.post("/", validarReserva, controladorReservas.crear);
  router.get("/:id", controladorReservas.mostrarDetalle);

  router.get("/:id/estado", controladorReservas.mostrarCambioParcial);
  router.post("/:id/estado", controladorReservas.guardarCambioParcial);

  router.get("/:id/eliminar", controladorReservas.mostrarEliminar);
  router.post("/:id/eliminar", controladorReservas.eliminarWeb);

  return router;
}

module.exports = { crearRouterReservas };
