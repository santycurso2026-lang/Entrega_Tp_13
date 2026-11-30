const mongoose = require("mongoose");
const { Reserva } = require("../modelos/reservas");

// Mapea un documento de Mongoose a un objeto público limpio con ID en string
// y un valor por defecto para `estado`, evitando exponer la estructura interna de la BD.
function representarReserva(documento) {
  return {
    id: documento._id.toString(),
    estudiante: documento.estudiante,
    email: documento.email,
    sala: documento.sala,
    fecha: documento.fecha,
    turno: documento.turno,
    personas: documento.personas,
    estado: documento.estado || "pendiente",
  };
}

// Escapa caracteres especiales de expresiones regulares para que el texto ingresado
// en `q` se busque de forma literal (por ejemplo "+", "[" o ".*").
function escaparTexto(texto) {
  const especiales = "\\^$.*+?()[]{}|";
  let literal = "";
  for (const caracter of texto) {
    if (especiales.includes(caracter)) literal += "\\";
    literal += caracter;
  }
  return literal;
}

function crearServicioReservasMongo() {
  // Valida que el ID tenga formato de ObjectId antes de consultar o modificar en MongoDB.
  function comprobarId(id) {
    if (!mongoose.isObjectIdOrHexString(id)) {
      const error = new Error("Identificador inválido");
      error.codigo = "ID_INVALIDO";
      throw error;
    }
  }

  // Conserva el listado heredado con filtro opcional por sala.
  async function listar(salaFiltro) {
    const filtro = {};
    if (salaFiltro !== undefined) {
      if (typeof salaFiltro !== "string" || !salaFiltro.trim()) {
        const error = new Error("Sala de filtro inválida");
        error.codigo = "FILTRO_INVALIDO";
        throw error;
      }
      filtro.sala = salaFiltro.trim();
    }
    const documentos = await Reserva.find(filtro).lean();
    return documentos.map(representarReserva);
  }

  // Busca una reserva puntual por ID; devuelve null si no existe.
  async function obtenerPorId(id) {
    comprobarId(id);
    const documento = await Reserva.findById(id).lean();
    return documento ? representarReserva(documento) : null;
  }

  // Crea una nueva reserva aplicando las reglas del esquema de Mongoose.
  async function crear(datos) {
    const documento = await Reserva.create({
      estudiante: datos.estudiante,
      email: datos.email,
      sala: datos.sala,
      fecha: datos.fecha,
      turno: datos.turno,
      personas: datos.personas,
    });
    return representarReserva(documento);
  }

  // Devuelve la cantidad total de documentos en la colección.
  async function contar() {
    return await Reserva.countDocuments();
  }

  // Reemplaza por completo una reserva existente validando el esquema y devolviendo el documento actualizado.
  async function reemplazar(id, datos) {
    comprobarId(id);
    const reemplazo = {
      estudiante: datos.estudiante,
      email: datos.email,
      sala: datos.sala,
      fecha: datos.fecha,
      turno: datos.turno,
      personas: datos.personas,
      estado: datos.estado,
    };
    const documento = await Reserva.findOneAndReplace({ _id: id }, reemplazo, {
      runValidators: true,
      returnDocument: "after",
      upsert: false,
    });
    return documento ? representarReserva(documento) : null;
  }

  // Aplica actualizaciones parciales únicamente sobre campos permitidos y explícitos.
  async function actualizar(id, datos) {
    comprobarId(id);
    const cambios = {};
    for (const campo of [
      "estudiante",
      "email",
      "sala",
      "fecha",
      "turno",
      "personas",
      "estado",
    ]) {
      if (Object.hasOwn(datos, campo)) cambios[campo] = datos[campo];
    }
    if (Object.keys(cambios).length === 0) {
      const error = new Error("Actualización vacía");
      error.codigo = "ENTRADA_INVALIDA";
      throw error;
    }
    const documento = await Reserva.findOneAndUpdate(
      { _id: id },
      { $set: cambios },
      { runValidators: true, returnDocument: "after", upsert: false },
    );
    return documento ? representarReserva(documento) : null;
  }

  // Elimina una reserva por ID e indica si se borró exactamente un registro.
  async function eliminar(id) {
    comprobarId(id);
    const resultado = await Reserva.deleteOne({ _id: id });
    return resultado.deletedCount === 1;
  }

  // Consulta compartida para web y /api/reservas/consulta:
  // combina búsqueda literal en `estudiante` + igualdad exacta en `sala`,
  // ordena con desempate por `_id` y pagina sobre el total filtrado.
  async function buscar(criterios) {
    const filtro = {};
    if (criterios.q !== "") {
      filtro.estudiante = {
        $regex: escaparTexto(criterios.q),
        $options: "i",
      };
    }
    if (criterios.sala !== "") {
      
      filtro.sala = criterios.sala;
    }


    // Lista blanca de ordenamientos; `_id: 1` garantiza estabilidad entre páginas.
    let ordenMongo = { estudiante: 1, _id: 1 };
    if (criterios.orden === "personas-asc") {
      ordenMongo = { personas: 1, _id: 1 };
    }
    if (criterios.orden === "personas-desc") {
      ordenMongo = { personas: -1, _id: 1 };
    }

    // Se cuenta con el mismo `filtro` para reflejar el total real de coincidencias.
    const total = await Reserva.countDocuments(filtro);
    const paginas = total === 0 ? 0 : Math.ceil(total / criterios.limite);
    const salto = (criterios.pagina - 1) * criterios.limite;

    const documentos = await Reserva.find(filtro)
      .select("estudiante email sala fecha turno personas estado")
      .sort(ordenMongo)
      .skip(salto)
      .limit(criterios.limite)
      .lean();

    return {
      datos: documentos.map(representarReserva),
      pagina: criterios.pagina,
      limite: criterios.limite,
      total,
      paginas,
    };
  }

  // Mantiene la consulta previa intacta para no romper compatibilidad con entregas anteriores.
  async function consultar(sala, orden = "estudiante", pagina = 1, limite = 2) {
    const filtro = {};
    if (sala !== undefined) {
      filtro.sala = sala.trim();
    }

    let ordenMongo = { estudiante: 1, _id: 1 };
    if (orden === "estudiante") {
      ordenMongo = { estudiante: 1, _id: 1 };
    }
    if (orden === "personas-asc") {
      ordenMongo = { personas: 1, _id: 1 };
    }
    if (orden === "personas-desc") {
      ordenMongo = { personas: -1, _id: 1 };
    }

    const salto = (pagina - 1) * limite;
    const total = await Reserva.countDocuments(filtro);
    const paginas = total === 0 ? 0 : Math.ceil(total / limite);

    const documentos = await Reserva.find(filtro)
      .select("estudiante email sala fecha turno personas estado")
      .sort(ordenMongo)
      .skip(salto)
      .limit(limite)
      .lean();

    return {
      datos: documentos.map(representarReserva),
      pagina,
      limite,
      total,
      paginas,
    };
  }

  // Expone todas las operaciones del servicio, incluyendo `buscar` para el TP 13.
  return {
    listar,
    obtenerPorId,
    crear,
    contar,
    reemplazar,
    actualizar,
    eliminar,
    buscar,
    consultar,
  };
}

module.exports = { crearServicioReservasMongo };
