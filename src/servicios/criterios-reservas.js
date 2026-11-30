// Esta función recibe "query" (que en Express es req.query, o sea, los parámetros
// que vienen en la URL después del "?", por ejemplo: ?q=ana&sala=Sala+Norte).
function leerCriterios(query) {
  // Lista blanca: SOLO aceptamos estos 5 nombres de parámetros.
  // Si llega cualquier otro (por ejemplo "?sort=1" o "?admin=true"), lo rechazamos.
  const permitidos = ["q", "sala", "orden", "pagina", "limite"];

  // Recorremos cada clave ("campo") que vino en la URL.
  for (const campo of Object.keys(query)) {
    // 1) Control de nombres desconocidos:
    if (!permitidos.includes(campo)) {
      const error = new Error("Parámetro no permitido.");
      error.codigo = "ENTRADA_INVALIDA";
      throw error; // Cortamos acá y lanzamos el error hacia el controlador/manejador.
    }

    // 2) Control de tipo y parámetros repetidos:
    // En la URL, un parámetro normal llega como "string" (texto).
    // Si alguien repite "?q=ana&q=bruno" o manda "?q[$ne]=", Express suele convertirlo
    // en un array o en un objeto, NO en un string. Al exigir "string", frenamos eso.
    if (typeof query[campo] !== "string") {
      const error = new Error("Enviá un solo texto por parámetro.");
      error.codigo = "ENTRADA_INVALIDA";
      throw error;
    }
  }

  // Normalizamos textos:
  // "query.q ?? ''" significa: si "q" no vino (es undefined), usá "" (texto vacío).
  // ".trim()" borra espacios en blanco al principio y al final (ej: "  ana  " -> "ana").
  // Si queda vacío "", significa "no filtrar por este campo".
  const q = (query.q ?? "").trim();
  const sala = (query.sala ?? "").trim();

  // Si "orden" no viene en la URL, por defecto ordenamos por "estudiante".
  // Ojo: si viene vacío (?orden=), NO usa "estudiante" porque ?? solo actúa con null/undefined;
  // pasa a la validación de abajo y se rechaza como orden no permitido.
  const orden = query.orden ?? "estudiante";

  // Control de longitud máxima para evitar textos exageradamente largos.
  if (q.length > 60 || sala.length > 80) {
    const error = new Error("Criterio demasiado largo.");
    error.codigo = "ENTRADA_INVALIDA";
    throw error;
  }

  // Solo dejamos pasar estas tres opciones de ordenamiento.
  if (!["estudiante", "personas-asc", "personas-desc"].includes(orden)) {
    const error = new Error("Orden no permitido.");
    error.codigo = "ENTRADA_INVALIDA";
    throw error;
  }

  // Validación de "pagina":
  // Por defecto es 1. Si el usuario envió "pagina", la convertimos a número con Number(...).
  // Number.isInteger(pagina) verifica que sea un entero (rechaza decimales como 1.5,
  // textos como "abc", NaN o Infinity). También verificamos que esté entre 1 y 1000.
  let pagina = 1;
  if (query.pagina !== undefined) {
    pagina = Number(query.pagina);
    if (!Number.isInteger(pagina) || pagina < 1 || pagina > 1000) {
      const error = new Error("Página fuera de rango.");
      error.codigo = "ENTRADA_INVALIDA";
      throw error;
    }
  }

  // Validación de "limite" (cuántos resultados mostrar por página):
  // Por defecto es 2. Si viene, debe ser un número entero entre 1 y 20.
  let limite = 2;
  if (query.limite !== undefined) {
    limite = Number(query.limite);
    if (!Number.isInteger(limite) || limite < 1 || limite > 20) {
      const error = new Error("Límite fuera de rango.");
      error.codigo = "ENTRADA_INVALIDA";
      throw error;
    }
  }

  // Devolvemos todos los criterios ya limpios y validados para que el servicio
  // de MongoDB los use sin tener que volver a confiar en datos crudos de la URL.
  return { q, sala, orden, pagina, limite };
}

module.exports = { leerCriterios };
