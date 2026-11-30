import { validatePlay } from "../shared/play.js";
import { HttpError } from "./http-error.js";

// La persona que llama abre la transacción. La cartelera no puede quedar con una ficha a medias.
export async function registerPlay(db, fields, cover = null) {
  const { errors, value } = validatePlay(fields);
  if (Object.keys(errors).length)
    throw new HttpError(400, "Revisa los campos señalados.", errors);
  const { titulo, autor, duracion_minutos, sinopsis, video_avance_url } = value;
  // Serializa publicaciones del mismo autor, incluso si llegan desde dos sesiones.
  await db.query("SELECT pg_advisory_xact_lock(17214, hashtext(lower($1)))", [
    autor,
  ]);
  let dramaturgo = (
    await db.query(
      "SELECT * FROM dramaturgo WHERE lower(nombre_completo)=lower($1) ORDER BY id_dramaturgo LIMIT 1",
      [autor],
    )
  ).rows[0];
  if (dramaturgo) {
    const duplicate = await db.query(
      `SELECT 1 FROM obra o JOIN obra_dramaturgo od USING(id_obra)
       WHERE od.id_dramaturgo=$1 AND lower(o.titulo)=lower($2) LIMIT 1`,
      [dramaturgo.id_dramaturgo, titulo],
    );
    if (duplicate.rowCount)
      throw new HttpError(409, "Ya hay una ficha con ese título y autor.");
  } else {
    dramaturgo = (
      await db.query(
        "INSERT INTO dramaturgo(nombre_completo) VALUES($1) RETURNING *",
        [autor],
      )
    ).rows[0];
  }
  const obra = (
    await db.query(
      `INSERT INTO obra(titulo,genero,sinopsis,duracion_minutos,imagen,video_avance_url)
     VALUES($1,'Teatro',$2,$3,'portada-teatro.png',$4) RETURNING *`,
      [titulo, sinopsis, duracion_minutos, video_avance_url],
    )
  ).rows[0];
  if (cover) {
    await db.query(
      "INSERT INTO portada_obra(id_obra,contenido) VALUES($1,$2)",
      [obra.id_obra, cover],
    );
    obra.imagen = `/api/obras/${obra.id_obra}/portada`;
    await db.query("UPDATE obra SET imagen=$1 WHERE id_obra=$2", [
      obra.imagen,
      obra.id_obra,
    ]);
  }
  const autoria = (
    await db.query(
      "INSERT INTO obra_dramaturgo(id_obra,id_dramaturgo) VALUES($1,$2) RETURNING *",
      [obra.id_obra, dramaturgo.id_dramaturgo],
    )
  ).rows[0];
  const produccion = (
    await db.query(
      "INSERT INTO produccion(id_obra,nombre_montaje,estado) VALUES($1,$2,'CARTELERA') RETURNING *",
      [obra.id_obra, titulo],
    )
  ).rows[0];
  return { obra, dramaturgo, autoria, produccion };
}

export async function addPerformance(db, workId, body) {
  const active = await db.query(
    "SELECT id_obra FROM obra WHERE id_obra=$1 AND NOT retirada FOR UPDATE",
    [workId],
  );
  if (!active.rowCount)
    throw new HttpError(409, "La obra está retirada o no existe.");
  const room = body.id_sala,
    text = body.inicio_local;
  // El formulario recoge hora boliviana, independientemente del huso horario del navegador.
  const local =
    typeof text === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(text)
      ? new Date(text + ":00Z")
      : new Date(NaN);
  if (
    !Number.isFinite(local.getTime()) ||
    local.toISOString().slice(0, 16) !== text
  )
    throw new HttpError(400, "Revisa la fecha y la hora de la función.");
  const start = new Date(text + ":00-04:00");
  if (start.getTime() <= Date.now())
    throw new HttpError(400, "Elige una fecha y hora futuras en La Paz.");
  if (!Number.isSafeInteger(room) || room < 1)
    throw new HttpError(400, "Selecciona una sala activa.");
  const show = (
    await db.query(
      `SELECT p.id_produccion,o.duracion_minutos FROM produccion p JOIN obra o USING(id_obra)
     WHERE p.id_obra=$1 AND p.estado='CARTELERA' ORDER BY p.id_produccion DESC LIMIT 1`,
      [workId],
    )
  ).rows[0];
  if (!show)
    throw new HttpError(404, "Esta obra no tiene un montaje en cartelera.");
  const hall = await db.query(
    "SELECT id_sala FROM sala WHERE id_sala=$1 AND activa FOR UPDATE",
    [room],
  );
  if (!hall.rowCount) throw new HttpError(404, "La sala no está disponible.");
  const end = new Date(start.getTime() + show.duracion_minutos * 60000);
  if (
    (
      await db.query(
        `SELECT 1 FROM funcion WHERE id_sala=$1 AND estado='PROGRAMADA'
     AND fecha_hora_inicio<$3 AND fecha_hora_fin>$2 LIMIT 1`,
        [room, start, end],
      )
    ).rowCount
  )
    throw new HttpError(409, "La sala ya tiene otra función en ese horario.");
  const funcion = (
    await db.query(
      `INSERT INTO funcion(id_produccion,id_sala,fecha_hora_inicio,fecha_hora_fin,estado)
     VALUES($1,$2,$3,$4,'PROGRAMADA') RETURNING *`,
      [show.id_produccion, room, start, end],
    )
  ).rows[0];
  const butacas = (
    await db.query(
      `INSERT INTO funcion_butaca(id_funcion,id_butaca,habilitada)
     SELECT $1,id_butaca,true FROM butaca WHERE id_sala=$2 AND activa RETURNING *`,
      [funcion.id_funcion, room],
    )
  ).rows;
  if (!butacas.length)
    throw new HttpError(
      409,
      "Esta sala no tiene butacas activas. Elige otra sala.",
    );
  return { funcion, butacas };
}

export async function retirePlay(db, id) {
  const work = (
    await db.query("SELECT id_obra FROM obra WHERE id_obra=$1 FOR UPDATE", [id])
  ).rows[0];
  if (!work) throw new HttpError(404, "Obra no encontrada.");
  // Usa los mismos bloqueos que reservar y cambiar horarios.
  await db.query(
    "SELECT f.id_funcion FROM funcion f JOIN produccion p USING(id_produccion) WHERE p.id_obra=$1 ORDER BY f.id_funcion FOR UPDATE OF f",
    [id],
  );
  const pending = await db.query(
    `SELECT 1 FROM reserva r JOIN funcion f USING(id_funcion) JOIN produccion p USING(id_produccion)
     WHERE p.id_obra=$1 AND r.estado='CONFIRMADA' AND f.fecha_hora_fin>now() LIMIT 1`,
    [id],
  );
  if (pending.rowCount)
    throw new HttpError(
      409,
      "No puedes retirar esta obra: tiene reservas confirmadas para una función futura o en curso.",
    );
  const underway = await db.query(
    `SELECT 1 FROM funcion f JOIN produccion p USING(id_produccion) WHERE p.id_obra=$1
     AND f.estado='PROGRAMADA' AND f.fecha_hora_inicio<=now() AND f.fecha_hora_fin>now() LIMIT 1`,
    [id],
  );
  if (underway.rowCount)
    throw new HttpError(
      409,
      "Espera a que termine la función en curso antes de retirar esta obra.",
    );
  await db.query(
    `UPDATE funcion SET estado='CANCELADA' WHERE id_produccion IN
    (SELECT id_produccion FROM produccion WHERE id_obra=$1) AND estado='PROGRAMADA' AND fecha_hora_inicio>now()`,
    [id],
  );
  await db.query("UPDATE obra SET retirada=true WHERE id_obra=$1", [id]);
}
