import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import AdminOnly from "../components/AdminOnly.jsx";
import AdminNav from "../components/AdminNav.jsx";
import Dialog from "../components/Dialog.jsx";
import { useTheater } from "../TheaterContext.jsx";
import { getAuthors, normalize, workCoverUrl } from "../services/theater.js";
import { usePageNavigation } from "../hooks/usePageNavigation.js";

function Manager() {
  const { catalog, retireWork } = useTheater();
  const [query, setQuery] = useState(""),
    [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const lock = useRef(false);
  const works = catalog.obras.filter(
    (w) =>
      !w.retirada &&
      normalize(w.titulo + " " + getAuthors(catalog, w.id_obra)).includes(
        normalize(query),
      ),
  );
  async function confirm() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await retireWork(selected.id_obra);
      setMessage(
        "Se retiró «" + selected.titulo + "». Su historial se conserva.",
      );
      setSelected(null);
    } catch (e) {
      setError(e.message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <section className="container section">
      <AdminNav />
      <header className="editor-heading">
        <p className="eyebrow">ADMINISTRACIÓN / OBRAS</p>
        <h1 className="page-title">
          Gestionar <em>obras.</em>
        </h1>
        <p>
          Retira las obras que ya no deben aparecer en el sitio. El historial de
          reservas y reportes se conserva.
        </p>
      </header>
      <div className="editor-actions">
        <label className="search-field">
          <span className="sr-only">Buscar obra para retirar</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por título o autor"
          />
        </label>
        <Link className="button gold" to="/administracion/obras/nueva">
          Registrar obra
        </Link>
      </div>
      <p role="status" className="form-status">
        {message || works.length + " obra(s) disponibles"}
      </p>
      <ul className="manage-plays">
        {works.map((work) => (
          <li key={work.id_obra}>
            <img
              src={workCoverUrl(work)}
              alt=""
              width="80"
              height="100"
              loading="lazy"
            />
            <div>
              <h2>{work.titulo}</h2>
              <p>
                {getAuthors(catalog, work.id_obra)} · {work.duracion_minutos}{" "}
                min
              </p>
            </div>
            <div className="editor-actions">
              <Link className="text-button" to={`/obras/${work.id_obra}`}>
                Ver ficha
              </Link>
              <button
                type="button"
                className="button outline"
                onClick={() => {
                  setSelected(work);
                  setError("");
                  setMessage("");
                }}
                aria-label={"Retirar " + work.titulo}
              >
                Retirar obra
              </button>
            </div>
          </li>
        ))}
      </ul>
      {!works.length && (
        <p className="empty-state">
          No hay obras que coincidan con esta búsqueda.
        </p>
      )}
      {selected && (
        <Dialog
          id="retire-work"
          labelledBy="retire-title"
          closeLabel="Cerrar confirmación"
          onDismiss={() => {
            if (!lock.current) setSelected(null);
          }}
        >
          <h2 id="retire-title">¿Retirar esta obra?</h2>
          <p className="dialog-intro">
            <strong>{selected.titulo}</strong> dejará de aparecer en la
            cartelera, el carrusel y el archivo público. Sus funciones futuras
            sin reservas se cancelarán.
          </p>
          <p>
            Si tiene reservas confirmadas para una función futura o en curso, no
            se retirará. El historial anterior permanecerá guardado.
          </p>
          {error && (
            <p className="form-status error" role="alert">
              {error}
            </p>
          )}
          <div className="editor-actions" aria-busy={busy}>
            <button
              className="button outline"
              type="button"
              disabled={busy}
              autoFocus
              onClick={() => setSelected(null)}
            >
              Volver sin retirar
            </button>
            <button
              className="button gold"
              type="button"
              disabled={busy}
              onClick={confirm}
            >
              {busy ? "Retirando…" : "Confirmar retiro"}
            </button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
export default function ManagePlaysPage() {
  usePageNavigation("Gestionar obras · Teatro UCB");
  return (
    <AdminOnly>
      <Manager />
    </AdminOnly>
  );
}
