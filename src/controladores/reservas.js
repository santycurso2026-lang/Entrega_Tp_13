const { URLSearchParams } = require("node:url");

const { leerCriterios } = require("../servicios/criterios-reservas.js");

function crearControladorReservas(servicio) {
  // Esta función atiende la vista web de reservas (GET /reservas).
  // Primero limpia y valida lo que vino en la URL (`req.query`) con `leerCriterios`.
  // Después le pide a `servicio.buscar` los datos ya filtrados, ordenados y paginados.
  // Por último, le manda a la plantilla EJS las reservas de esta página, los criterios
  // usados, el resumen de paginación y la función `enlacePagina` para moverse entre páginas.
  async function listar(req, res, next) {
    try {
      const criterios = leerCriterios(req.query);

      const resultado = await servicio.buscar(criterios);

      // Arma el link para ir a otra `pagina` sin perder lo que el usuario ya buscó
      // o filtró (`q`, `sala`, `orden` y `limite`). `URLSearchParams` se encarga de
      // codificar bien espacios, tildes o símbolos como `+` y `&` en la URL.
      function enlacePagina(pagina) {
        const parametros = new URLSearchParams({
          q: criterios.q,

          sala: criterios.sala,

          orden: criterios.orden,

          limite: String(criterios.limite),

          pagina: String(pagina),
        });

        return `/reservas?${parametros.toString()}`;
      }

      res.render("reservas/lista", {
        titulo: "Reservas",

        reservas: resultado.datos,

        criterios,

        resultado,

        enlacePagina,
      });
    } catch (error) {
      next(error);
    }
  }

  // Endpoint de consulta del TP 13 (`GET /api/reservas/consulta`): comparte
  // `leerCriterios` y `servicio.buscar` con la vista web y devuelve directo el
  // objeto paginado (`datos`, `pagina`, `limite`, `total`, `paginas`) en JSON.
  async function consultarApi(req, res, next) {
    try {
      const criterios = leerCriterios(req.query);

      const resultado = await servicio.buscar(criterios);

      res.json(resultado);
    } catch (error) {
      next(error);
    }
  }

  // Devuelve el conteo total de reservas en la colección.
  async function estado(req, res, next) {
    try {
      const total = await servicio.contar();
      res.json({ total }); // O la forma en que tu proyecto devuelva el estado
    } catch (error) {
      next(error);
    }
  }

  // Renderiza el formulario de alta con las opciones válidas de sala y turno.
  function mostrarFormulario(req, res) {
    res.render("reservas/nueva", {
      titulo: "Nueva reserva",
      error: null,
      valores: {},
      salasPermitidas: ["Sala Norte", "Sala Sur", "Sala Multimedia"], // 👈 Agregado
      turnosPermitidos: ["Mañana", "Tarde", "Noche"], // 👈 Agregado
    });
  }

  // Busca una reserva por ID y muestra su ficha; si no existe, responde 404.
  async function mostrarDetalle(req, res, next) {
    try {
      const reserva = await servicio.obtenerPorId(req.params.id);
      if (!reserva) {
        return res.status(404).render("no-encontrado", {
          titulo: "Reserva no encontrada",
          mensaje: "No existe una reserva con ese identificador.",
        });
      }
      res.render("reservas/detalle", { titulo: reserva.estudiante, reserva });
    } catch (error) {
      next(error);
    }
  }

  // Persiste una reserva ya validada por el middleware previo y redirige al listado.
  async function crear(req, res, next) {
    try {
      await servicio.crear(req.reservaValidada);
      res.redirect("/reservas");
    } catch (error) {
      next(error);
    }
  }

  // 1. GET: Mostrar el formulario de edición precargado
  async function mostrarEdicion(req, res, next) {
    try {
      const { id } = req.params;

      const reserva = await servicio.obtenerPorId(id);
      if (!reserva) {
        return res.status(404).render("no-encontrado", {
          titulo: "Reserva no encontrada",
          mensaje: "La reserva ya no existe.",
        });
      }

      // Manejo seguro de la fecha (si es string la usa directo, si es Date la convierte)
      let fechaFormateada = "";
      if (reserva.fecha) {
        if (typeof reserva.fecha === "string") {
          fechaFormateada = reserva.fecha.trim();
        } else if (reserva.fecha instanceof Date) {
          fechaFormateada = reserva.fecha.toISOString().split("T")[0];
        }
      }

      const valores = {
        estudiante: reserva.estudiante ?? "",
        email: reserva.email ?? "",
        sala: reserva.sala ?? "",
        fecha: fechaFormateada,
        turno: reserva.turno ?? "",
        personas: reserva.personas ?? "",
        estado: reserva.estado ?? "pendiente",
      };

      res.render("reservas/editar", {
        titulo: "Editar reserva",
        error: null,
        id: reserva.id,
        reserva,
        valores,
        salasPermitidas: ["Sala Norte", "Sala Sur", "Sala Multimedia"], // 👈 Obligatorio para el select
        turnosPermitidos: ["Mañana", "Tarde", "Noche"], // 👈 Obligatorio para el select
      });
    } catch (error) {
      next(error);
    }
  }

  // POST: valida los campos enviados en edición, reemplaza el documento y
  // redirige con `303 See Other` al detalle de la reserva actualizada.
  async function guardarEdicion(req, res, next) {
    try {
      const reserva = await servicio.obtenerPorId(req.params.id);
      if (!reserva) {
        return res.status(404).render("no-encontrado", {
          titulo: "Reserva no encontrada",
          mensaje: "La reserva ya no existe. No se guardaron cambios.",
        });
      }

      const datos = req.body ?? {};

      //  Solución 1: Agregamos .trim() a todos los strings para limpiar espacios accidentales
      const valores = {
        estudiante:
          typeof datos.estudiante === "string" ? datos.estudiante.trim() : "",
        email: typeof datos.email === "string" ? datos.email.trim() : "",
        sala: typeof datos.sala === "string" ? datos.sala.trim() : "",
        fecha: typeof datos.fecha === "string" ? datos.fecha.trim() : "",
        turno: typeof datos.turno === "string" ? datos.turno.trim() : "",
        personas:
          typeof datos.personas === "string" ? datos.personas.trim() : "",
        estado: typeof datos.estado === "string" ? datos.estado.trim() : "",
      };

      const permitidos = [
        "estudiante",
        "email",
        "sala",
        "fecha",
        "turno",
        "personas",
        "estado",
      ];

      let hayCamposExtra = false;
      for (const campo of Object.keys(datos)) {
        if (!permitidos.includes(campo)) hayCamposExtra = true;
      }

      const personas = valores.personas === "" ? NaN : Number(valores.personas);

      const salasValidas = ["Sala Norte", "Sala Sur", "Sala Multimedia"];
      const turnosValidos = ["Mañana", "Tarde", "Noche"];
      const estadosValidos = ["pendiente", "confirmada"];

      const emailValido = valores.email.includes("@");

      if (
        hayCamposExtra ||
        !valores.estudiante ||
        !emailValido ||
        !salasValidas.includes(valores.sala) ||
        !valores.fecha ||
        !turnosValidos.includes(valores.turno) ||
        !Number.isFinite(personas) ||
        !Number.isInteger(personas) ||
        personas < 1 ||
        personas > 6 ||
        !estadosValidos.includes(valores.estado)
      ) {
        // Guarda el contexto por si un error de validación pasa al middleware centralizado.
        res.locals.formularioEdicion = {
          id: reserva.id,
          valores,
          salasPermitidas: salasValidas,
          turnosPermitidos: turnosValidos,
        };
        return res.status(400).render("reservas/editar", {
          titulo: "Editar reserva",
          error:
            "Por favor, completá todos los campos correctamente (revisá email, sala, turno, personas de 1 a 6 y estado).",
          id: reserva.id,
          reserva,
          valores,
          salasPermitidas: salasValidas, // Solución 2: Evita errores si la validación falla
          turnosPermitidos: turnosValidos, // Solución 2: Evita errores si la validación falla
        });
      }

      const reemplazo = {
        estudiante: valores.estudiante,
        email: valores.email,
        sala: valores.sala,
        fecha: valores.fecha,
        turno: valores.turno,
        personas,
        estado: valores.estado,
      };

      const actualizado = await servicio.reemplazar(reserva.id, reemplazo);
      if (!actualizado) {
        return res.status(404).render("no-encontrado", {
          titulo: "Reserva no encontrada",
          mensaje: "La reserva ya no existe. No se guardaron cambios.",
        });
      }

      res.redirect(303, `/reservas/${actualizado.id}`);
    } catch (error) {
      next(error);
    }
  }

  // GET  Mostrar el formulario de cambio parcial --practico 12
  async function mostrarCambioParcial(req, res, next) {
    try {
      const reserva = await servicio.obtenerPorId(req.params.id);
      if (!reserva) {
        return res.status(404).render("no-encontrado", {
          titulo: "Recurso no encontrado",
          mensaje: "No existe el registro solicitado. No se guardaron cambios.",
        });
      }
      res.render("reservas/estado", {
        titulo: "Cambiar estado",
        error: null,
        id: reserva.id,
        valores: { estado: reserva.estado ?? "pendiente" },
      });
    } catch (error) {
      next(error);
    }
  }

  // Guardar el cambio parcial --practico 12
  async function guardarCambioParcial(req, res, next) {
    try {
      const reserva = await servicio.obtenerPorId(req.params.id);
      if (!reserva) {
        return res.status(404).render("no-encontrado", {
          titulo: "Recurso no encontrado",
          mensaje: "No existe el registro solicitado. No se guardaron cambios.",
        });
      }

      const datos = req.body ?? {};
      const valores = {
        estado: typeof datos.estado === "string" ? datos.estado : "",
      };

      const campoValido =
        valores.estado === "pendiente" || valores.estado === "confirmada";
      const claves = Object.keys(datos);
      const esUnSoloCampoEstado = claves.length === 1 && claves[0] === "estado";

      if (!esUnSoloCampoEstado || !campoValido) {
        return res.status(400).render("reservas/estado", {
          titulo: "Cambiar estado",
          error:
            "Enviá únicamente el estado con una de las opciones indicadas.",
          id: reserva.id,
          valores,
        });
      }

      res.locals.formularioParcial = { id: reserva.id, valores };
      const cambios = { estado: valores.estado };

      const actualizado = await servicio.actualizar(reserva.id, cambios);

      if (!actualizado) {
        return res.status(404).render("no-encontrado", {
          titulo: "Recurso no encontrado",
          mensaje: "No existe el registro solicitado. No se guardaron cambios.",
        });
      }

      return res.redirect(303, `/reservas/${actualizado.id}`);
    } catch (error) {
      next(error);
    }
  }

  //mostrar eliminar practico 12
  async function mostrarEliminar(req, res, next) {
    try {
      const reserva = await servicio.obtenerPorId(req.params.id);
      if (!reserva) {
        return res.status(404).render("no-encontrado", {
          titulo: "Reserva no encontrada",
          mensaje: "No existe una reserva con ese identificador.",
        });
      }
      res.render("reservas/eliminar", {
        titulo: "Confirmar eliminación",
        error: null,
        reserva,
      });
    } catch (error) {
      next(error);
    }
  }

  // eliminar web practico 12
  async function eliminarWeb(req, res, next) {
    try {
      const reserva = await servicio.obtenerPorId(req.params.id);
      if (!reserva) {
        return res.status(404).render("no-encontrado", {
          titulo: "Recurso no encontrado",
          mensaje: "No existe el registro solicitado. No se guardaron cambios.",
        });
      }
      const datos = req.body ?? {};
      if (Object.keys(datos).length !== 1 || datos.confirmar !== "si") {
        return res.status(400).render("reservas/eliminar", {
          titulo: "Confirmar eliminación",
          error: "La eliminación requiere confirmar desde este formulario.",
          reserva,
        });
      }
      const eliminado = await servicio.eliminar(reserva.id);
      if (!eliminado) {
        return res.status(404).render("no-encontrado", {
          titulo: "Recurso no encontrado",
          mensaje: "No existe el registro solicitado. No se guardaron cambios.",
        });
      }
      res.redirect(303, "/reservas");
    } catch (error) {
      next(error);
    }
  }

  // Consulta heredada de entregas anteriores (`servicio.consultar`) para mantener
  // compatibilidad sin modificar el flujo nuevo de `consultarApi` (`servicio.buscar`).
  async function listarApi(req, res, next) {
    try {
      const permitidos = ["sala", "orden", "pagina", "limite"];
      for (const campo of Object.keys(req.query)) {
        if (!permitidos.includes(campo)) {
          return res.status(400).json({ error: "Parámetro no permitido." });
        }
      }
      const sala = req.query.sala;
      if (sala !== undefined) {
        if (typeof sala !== "string" || sala.trim() === "") {
          return res
            .status(400)
            .json({ error: "El texto de sala debe tener contenido." });
        }
      }

      let orden = "estudiante";

      if (req.query.orden !== undefined) {
        orden = req.query.orden;
        if (
          orden !== "estudiante" &&
          orden !== "personas-asc" &&
          orden !== "personas-desc"
        ) {
          return res.status(400).json({ error: "Orden no permitido." });
        }
      }
      let pagina = 1;
      if (req.query.pagina !== undefined) {
        if (typeof req.query.pagina !== "string") {
          return res
            .status(400)
            .json({ error: "Enviá un solo valor de pagina." });
        }
        pagina = Number(req.query.pagina);
        if (!Number.isInteger(pagina) || pagina < 1 || pagina > 1000) {
          return res
            .status(400)
            .json({ error: "Página fuera del rango permitido." });
        }
      }

      let limite = 2;
      if (req.query.limite !== undefined) {
        if (typeof req.query.limite !== "string") {
          return res
            .status(400)
            .json({ error: "Enviá un solo valor de limite." });
        }
        limite = Number(req.query.limite);
        if (!Number.isInteger(limite) || limite < 1 || limite > 20) {
          return res
            .status(400)
            .json({ error: "Límite fuera del rango permitido." });
        }
      }

      const resultado = await servicio.consultar(sala, orden, pagina, limite);
      res.json(resultado);
    } catch (error) {
      next(error);
    }
  }

  // Devuelve una reserva por ID en JSON o responde 404 si no existe.
  async function obtenerApi(req, res, next) {
    try {
      const reserva = await servicio.obtenerPorId(req.params.id);
      if (!reserva) {
        return res.status(404).json({ error: "Reserva no encontrada." });
      }
      res.json(reserva);
    } catch (error) {
      next(error);
    }
  }

  // Crea una reserva desde la API y responde 201 con `Location` y el recurso creado.
  async function crearApi(req, res, next) {
    try {
      const reserva = await servicio.crear(req.reservaValidada);
      res.location(`/api/reservas/${reserva.id}`).status(201).json(reserva);
    } catch (error) {
      next(error);
    }
  }

  // Elimina una reserva por ID desde la API y responde 204 sin cuerpo.
  async function eliminarApi(req, res, next) {
    try {
      const eliminado = await servicio.eliminar(req.params.id);
      if (!eliminado) {
        return res.status(404).json({ error: "Recurso no encontrado." });
      }
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  }

  // Reemplaza por completo una reserva desde la API.
  async function reemplazarApi(req, res, next) {
    try {
      const reserva = await servicio.reemplazar(
        req.params.id,
        req.cambiosValidos,
      );
      if (!reserva) {
        return res.status(404).json({ error: "Recurso no encontrado." });
      }
      res.json(reserva);
    } catch (error) {
      next(error);
    }
  }

  // Actualiza parcialmente una reserva desde la API.
  async function actualizarApi(req, res, next) {
    try {
      const reserva = await servicio.actualizar(
        req.params.id,
        req.cambiosValidos,
      );
      if (!reserva) {
        return res.status(404).json({ error: "Recurso no encontrado." });
      }
      res.json(reserva);
    } catch (error) {
      next(error);
    }
  }

  // Exporta todas las acciones del controlador mantendo los nombres esperados
  // por el router y por la estructura original.
  return {
    listar,
    consultarApi,
    mostrarFormulario,
    mostrarDetalle,
    crear,
    listarApi,
    obtenerApi,
    crearApi,
    eliminarApi,
    reemplazarApi,
    actualizarApi,
    estado,
    mostrarEdicion,
    guardarEdicion,
    mostrarCambioParcial,
    guardarCambioParcial,
    mostrarEliminar,
    eliminarWeb,
  };
}
module.exports = { crearControladorReservas };
