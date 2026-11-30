# Reservas de Salas de Estudio

Aplicación web y API REST desarrolladas con Node.js, Express, EJS y MongoDB para la gestión de reservas de salas de estudio, con soporte para búsqueda literal, filtrado, ordenamiento y paginación compartidos entre la interfaz web y la API.

---

## 1. Requisitos e instalación

### Requisitos previos
* **Node.js** (v18 o superior)
* **npm** (incluido con Node.js)
* **MongoDB** en ejecución local o una instancia accesible mediante URI de conexión


### Pasos de instalación
1. Clonar el repositorio e ingresar a la carpeta del proyecto:
   ```bash
    git clone [https://github.com/tu-usuario/reservas-salas-u13.git] (https://github.com/tu-usuario/reservas-salas-u13.git)
   cd reservas-salas-u13
   
  
1 Instalar las dependencias declaradas en package.json y package-lock.json
npm install

npm ci
npm run check

2 Configurar las variables de entorno (ver sección siguiente).
# Copiar a .env solo para una ejecución local.
PORT=3000
NODE_ENV=development
MONGODB_USERNAME="xxxxxxxxxxxxx"
MONGODB_PASSWORD="xxxxxxxxxxx"
MONGODB_URI=mongodb+srv://saxxxxxxxxxx_db_user:xxxxxxxxxxxxxx@cluster0.m1noo6ixxx.mongodb.net/mercado-reservas-u13xxx?retryWrites=true&w=majority
## 2.1. Configuración (sin secretos)

Crear un archivo `.env` en la raíz del proyecto (excluido del control de versiones mediante `.gitignore`) a partir de `.env.example` (sin credenciales reales). Ejemplo de configuración:


3 Comprobar la conexión a la base de datos e iniciar el servidor:
node --env-file=.env scripts/comprobar-conexion.js
node --env-file=.env src/index.js


4 Acceder desde el navegador o Postman a http://localhost:3000

2. Configuración (sin secretos)
Crear un archivo .env en la raíz del proyecto (excluido del control de versiones mediante .gitignore). Ejemplo de configuración:
PORT=3000
MONGODB_URI=mongodb://127.0.0.1:27017/reservas_salas_u13

3.1. Modelo de datos (Reserva)
Cada documento de la colección representa una reserva con los siguientes campos:
id	string (ObjectId)	Identificador único de la reserva
estudiante	string	Nombre y apellido del estudiante
email	string	Correo electrónico de contacto
sala	string	Sala Norte, Sala Sur, Sala Multimedia
fecha	string (YYYY-MM-DD)	Fecha de la reserva
turno	string	Mañana, Tarde, Noche
personas	number	Cantidad de personas (1 a 6)
estado	string	pendiente, confirmada

Campo	      Tipo	   Descripción
id	        string  (ObjectId)	Identificador único de la reserva
estudiante	string	 Nombre y apellido del estudiante
email	      string	 Correo electrónico de contacto
sala	      string	 Sala asignada (ej. Sala Norte, Sala Sur)
fecha	      string   (YYYY-MM-DD)	Fecha de la reserva
turno	      string	 Turno (Mañana, Tarde, Noche)
personas	  number	 Cantidad de personas (1 a 6)
estado	    string	 Estado de la reserva (pendiente, confirmada)


4. Contratos de las rutas
La vista web y la API comparten la misma lógica de consulta (buscar) en la capa de servicio, sin que el servidor web realice peticiones HTTP internas a la API

Método	Ruta	                Descripción	Respuesta
GET	    /reservas	            Listado paginado con búsqueda, filtro y ordenamiento	200 OK (HTML) / 400 Bad Request
GET	    /reservas/nueva	      Formulario de creación de reserva	200 OK (HTML)
POST	  /reservas	            Crea una nueva reserva y redirige	302 / 303 o 400 Bad Request
GET	    /reservas/:id	        Muestra el detalle de una reserva específica	200 OK (HTML) / 404 Not Found
GET	    /reservas/:id/editar	Formulario de edición precargado	200 OK (HTML) / 404 Not Found
POST	/reservas/:id/editar	  Actualiza los datos de la reserva	302 / 303 o 400 Bad Request

4.2. Rutas de API (JSON)
GET /api/reservas/consulta
Registrada antes de /:id, consulta reservas aplicando búsqueda, filtro, ordenamiento y paginación mediante parámetros en la URL (query string)

4.2.1 Acceder desde el navegador o Postman a `http://localhost:3000`.

Consulta reservas aplicando búsqueda, filtro, ordenamiento y paginación mediante parámetros en la URL (query string).
- Query Params: q, sala, orden, pagina, limite
- Respuesta exitosa (200 OK):
{
  "datos": [
    {
      "id": "6b0615127937c66518e6ec45",
      "estudiante": "Ana Alba",
      "email": "ana.alba@example.com",
      "sala": "Sala Norte",
      "fecha": "2026-11-18",
      "turno": "Mañana",
      "personas": 1,
      "estado": "pendiente"
    }
  ],
  "pagina": 1,
  "limite": 2,
  "total": 8,
  "paginas": 4
}
Respuestas de error:

400 Bad Request: parámetros de consulta fuera de rango o con formato inválido ({ "error": "Mensaje descriptivo" }).

## 5. Criterios permitidos y búsqueda vs. filtro

- **Búsqueda (`q` — fragmento literal en `estudiante`):** busca un fragmento de texto en el nombre del estudiante sin distinguir mayúsculas ni minúsculas (`i`), escapando caracteres especiales de expresión regular (`+`, `[`, `.*`, etc.) como texto literal y bloqueando operadores de MongoDB desde la URL. No normaliza tildes ni aplica relevancia o búsqueda aproximada. Si queda vacío tras `trim()`, no restringe.
- **Filtro (`sala` — igualdad exacta):** aplica igualdad exacta sobre `sala` tras `trim()`, sin ignorar mayúsculas ni tildes. Si está vacío, no filtra por sala[cite: 2, 5, 7].

### Criterios aceptados por la consulta

| Parámetro | Tipo | Valores permitidos / Comportamiento | Valor por defecto |
| :--- | :--- | :--- | :--- |
| `q` | `string` | Fragmento literal sobre `estudiante`, `trim()`, máximo `60` caracteres; caracteres especiales escapados como texto literal | `""` (todos) |
| `sala` | `string` | Igualdad exacta sobre `sala`, `trim()`, máximo `80` caracteres | `""` (todas) |
| `orden` | `string` | `"estudiante"`, `"personas-asc"` o `"personas-desc"` (con desempate por `_id`); vacío o inválido se rechaza (`400`) | `"estudiante"` |
| `pagina` | `number` | Entero entre `1` y `1000` | `1` |
| `limite` | `number` | Entero entre `1` y `20` | 

6. Evidencias de pruebas reproducibles

6.1. Misma consulta en web y API (coincidencia de fichas e IDs)
- URL Web: http://localhost:3000/reservas?q=ana&sala=&orden=estudiante&limite=2
- URL API: http://localhost:3000/api/reservas/consulta?q=ana&sala=&orden=estudiante&limite=2

Resultado observado: Ambas rutas devuelven los mismos registros, con "pagina": 1, "limite": 2, "total": 8, "paginas": 4 y los IDs 6b0615127937c66518e6ec45 (Ana Alba) y 6b0615d6a751c70b8c805726 (Ana Berta).

6.2. Página siguiente conservando criterios
- URL Web: http://localhost:3000/reservas?pagina=2
- URL API: http://localhost:3000/api/reservas/consulta?pagina=2

Resultado observado: Mantiene "total": 8 y "paginas": 4, mostrando las fichas correspondientes a la página 2 (Ana Clara y Ana Diana). Al modificar el criterio de búsqueda desde la página 2 y pulsar Buscar, la navegación reinicia en pagina=1 sin enviar la página previa como campo oculto. Al pulsar Limpiar criterios, vuelve a /reservas con el límite predeterminado 2


### 6.3. Caso literal con signos
- **URL Web:** `http://localhost:3000/reservas?q=.*%2B%3F%5B%5D()`
  - **Resultado observado:** responde con código HTTP `200` (`2010` bytes en `152.587 ms`) y la traza `[BIB-0001] GET /reservas?q=.*%2B%3F%5B%5D() 200 158.13 ms` en consola (tras el arranque en `http://localhost:3000` y seguida de `GET /css/estilos.css 304` / `[BIB-0002]`), interpretando los caracteres especiales como texto literal sin provocar errores ni coincidencias generales.
- **URL API:** `http://localhost:3000/api/reservas/consulta?q=.*%2B%3F%5B%5D()`
  - **Resultado observado:** responde con código HTTP `200` (`56` bytes en `144.118 ms`) y la traza `[BIB-0003] GET /api/reservas/consulta?q=.*%2B%3F%5B%5D() 200 144.59 ms` en consola, devolviendo el objeto vacío (`datos: []`, `total: 0`, `paginas: 0`) sin error de expresión regular.


### 6.4. Consulta sin coincidencias
- **URL Web:** `http://localhost:3000/reservas?q=zzzzinexistente`
  - **Resultado observado:** responde con código HTTP `200` (`2017` bytes en `187.741 ms`) y la traza `[BIB-0004] GET /reservas?q=zzzzinexistente 200 189.77 ms` en consola (seguida de `GET /css/estilos.css 304` / `[BIB-0005]`), mostrando el mensaje de que no hay coincidencias para esos criterios, conservando `zzzzinexistente` en el formulario y sin mostrar controles de paginación.
- **URL API:** `http://localhost:3000/api/reservas/consulta?q=zzzzinexistente`
  - **Resultado observado:** responde con código HTTP `200` (`56` bytes en `169.767 ms`) y la traza `[BIB-0006] GET /api/reservas/consulta?q=zzzzinexistente 200 170.60 ms` en consola, devolviendo el objeto paginado sin coincidencias (`datos: []`, `total: 0`, `paginas: 0`).


### 6.5. Página o límite fuera de rango
- **URL API (página mayor al total):** `http://localhost:3000/api/reservas/consulta?pagina=99&limite=2`
  - **Resultado observado:** responde con código HTTP `200` (`57` bytes en `121.069 ms`) y traza `[BIB-0003] GET /api/reservas/consulta?pagina=99&limite=2 200 121.97 ms` en consola al solicitar una página fuera del rango disponible.
- **URL API (límite fuera de 1..20):** `http://localhost:3000/api/reservas/consulta?limite=50`
  - **Resultado observado:** rechaza la solicitud con código HTTP `400` (`51` bytes en `3.474 ms`), mostrando `Solicitud fallida: BIB-0003 Error` y la traza `[BIB-0003] GET /api/reservas/consulta?limite=50 400 4.75 ms` en consola.

### 6.6. Error de entrada
URL API: http://localhost:3000/api/reservas/consulta?pagina=-1&limite=abc

Resultado observado: HTTP 400 con registro en consola: Solicitud fallida: BIB-0001 Error / GET /api/reservas/consulta?pagina=-1&limite=abc 400 426.428 ms - 51 ([BIB-0001] GET /api/reservas/consulta?pagina=-1&limite=abc 400 454.19 ms).



### 6.7. Continuidad del CRUD
- **Alta (`GET /reservas/nueva` -> `POST /reservas`):** creación de reserva válida con selector de sala, fecha, turno y personas (`1` a `6`). Al iniciar la aplicación con `injected env (5) from .env` en `http://localhost:3000` (`GET /` `304` / `[BIB-0001]`, `GET /css/estilos.css` `304` / `[BIB-0002]`, `GET /reservas` `200` en `175.169 ms` / `2714` bytes con traza `[BIB-0003] GET /reservas 200 175.86 ms` y `GET /css/estilos.css` `304` / `[BIB-0004]`), se accede a `/reservas/nueva` y se envía una reserva válida por `POST /reservas` para guardarla en MongoDB y redirigir al listado o detalle.
- **Consulta (`GET /reservas` y `GET /reservas/:id`):** visualización de la reserva en el listado paginado (`GET /api/reservas/consulta` `200` / `[BIB-0008]`, tras verificar que `/reservas/consulta/6b0615127937c66518e6ec45` devuelve `404` / `[BIB-0007]`) y acceso al detalle de la reserva (`GET /reservas/6b0615127937c66518e6ec45` `200` / `[BIB-0009]`).
- **Edición (`GET /reservas/:id/editar` -> `POST /reservas/:id/editar`):** apertura del formulario de edición (`GET /reservas/6b0615127937c66518e6ec45/editar` `200` / `[BIB-0007]`, `[BIB-0016]`), guardado con redirección (`POST /reservas/6b0615127937c66518e6ec45/editar` `303` / `[BIB-0009]`) y verificación de que el enlace **Cancelar y volver al detalle** regresa a `/reservas/6b0615127937c66518e6ec45` (`200` / `[BIB-0018]`) sin guardar cambios, persistiendo los datos en MongoDB tras reiniciar el servidor.
