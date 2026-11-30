import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import AdminOnly from "../components/AdminOnly.jsx";
import AdminNav from "../components/AdminNav.jsx";
import { useTheater } from "../TheaterContext.jsx";
import { usePageNavigation } from "../hooks/usePageNavigation.js";
import { functionDate, getWork } from "../services/theater.js";

function ScheduleEditor({ workId }) {
  const { catalog, schedulePerformance } = useTheater();
  const work = getWork(catalog, workId);
  const halls = catalog.salas.filter((s) => s.activa);
  const [room, setRoom] = useState(halls[0]?.id_sala ?? "");
  const [start, setStart] = useState("");
  const [busy, setBusy] = useState(false),
    lock = useRef(false);
  const [error, setError] = useState(""),
    [saved, setSaved] = useState(null);
  const success = useRef(null);
  useEffect(() => {
    if (saved) success.current?.focus();
  }, [saved]);
  const inSeason =
    work &&
    !work.retirada &&
    catalog.producciones.some(
      (p) => p.id_obra === work.id_obra && p.estado === "CARTELERA",
    );
  async function submit(e) {
    e.preventDefault();
    if (lock.current) return;
    if (!start || !room) {
      setError("Elige la sala y la hora de inicio.");
      return;
    }
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      setSaved(
        await schedulePerformance(work.id_obra, {
          id_sala: Number(room),
          inicio_local: start,
        }),
      );
    } catch (e) {
      setError(e.message || "No se pudo programar la función.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <section className="container section play-editor">
      <AdminNav />
      <header className="editor-heading">
        <p className="eyebrow">ADMINISTRACIÓN / FUNCIONES</p>
        <h1 className="page-title">
          Programar <em>función.</em>
        </h1>
      </header>
      {!inSeason ? (
        <p className="form-status">
          No hay un montaje en cartelera para esta obra.{" "}
          <Link className="text-button" to="/#cartelera">
            Ver cartelera
          </Link>
        </p>
      ) : saved ? (
        <section className="editor-result" aria-labelledby="scheduled-title">
          <p className="eyebrow">RESERVAS ABIERTAS</p>
          <h2 id="scheduled-title" ref={success} tabIndex="-1">
            Función programada.
          </h2>
          <p>
            {work.titulo} · {functionDate(saved)} ·{" "}
            {halls.find((s) => s.id_sala === saved.id_sala)?.nombre}
          </p>
          <div className="editor-actions">
            <Link
              className="button gold"
              to={`/?funcion=${saved.id_funcion}#butacas`}
            >
              Ver butacas
            </Link>
            <Link className="text-button" to={`/obras/${work.id_obra}`}>
              Volver a la ficha
            </Link>
          </div>
        </section>
      ) : (
        <form
          className="editor-form schedule-editor"
          aria-busy={busy}
          onSubmit={submit}
        >
          <fieldset disabled={busy}>
            <legend>{work.titulo}</legend>
            <p className="editor-hint">
              La función durará {work.duracion_minutos} minutos. Al guardarla,
              se abrirán las reservas de las butacas activas de la sala.
            </p>
            <div className="editor-field">
              <label htmlFor="show-room">Sala</label>
              <select
                id="show-room"
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                required
              >
                {!halls.length && (
                  <option value="">No hay salas activas</option>
                )}
                {halls.map((s) => (
                  <option key={s.id_sala} value={s.id_sala}>
                    {s.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div className="editor-field">
              <label htmlFor="show-start">Fecha y hora en La Paz</label>
              <input
                id="show-start"
                type="datetime-local"
                value={start}
                onChange={(e) => setStart(e.target.value)}
                required
              />
            </div>
          </fieldset>
          {error && (
            <p className="form-status error" role="alert">
              {error}
            </p>
          )}
          <div className="editor-actions">
            <button className="button gold" disabled={busy || !halls.length}>
              {busy ? "Guardando…" : "Programar función"}
            </button>
            <Link className="text-button" to={`/obras/${work.id_obra}`}>
              Volver a la ficha
            </Link>
          </div>
        </form>
      )}
    </section>
  );
}
export default function NewPerformancePage() {
  const { id } = useParams();
  usePageNavigation("Programar función · Teatro UCB");
  return (
    <AdminOnly>
      <ScheduleEditor key={id} workId={id} />
    </AdminOnly>
  );
}
