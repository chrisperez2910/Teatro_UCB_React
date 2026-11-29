import { useCoverFile } from "../hooks/useCoverFile.js";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import AdminNav from "../components/AdminNav.jsx";
import AdminOnly from "../components/AdminOnly.jsx";
import { useTheater } from "../TheaterContext.jsx";
import { usePlayDraft } from "../hooks/usePlayDraft.js";
import { usePageNavigation } from "../hooks/usePageNavigation.js";
import { assetUrl } from "../services/theater.js";
import { PLAY_LIMITS, validatePlay } from "../../shared/play.js";

const inputs = [
  {
    name: "titulo",
    label: "Título de la obra",
    placeholder: "Ej.: Antígona",
    maxLength: PLAY_LIMITS.titulo,
  },
  {
    name: "autor",
    label: "Autor o autora",
    placeholder: "Ej.: Sófocles",
    maxLength: PLAY_LIMITS.autor,
  },
  {
    name: "duracion_minutos",
    label: "Duración en minutos",
    type: "number",
    placeholder: "Ej.: 90",
    min: 1,
    max: PLAY_LIMITS.minutos,
    step: 1,
  },
  {
    name: "sinopsis",
    label: "Descripción breve",
    placeholder: "¿Quién protagoniza la historia y qué está en juego?",
    maxLength: PLAY_LIMITS.sinopsis,
  },
  {
    name: "video_avance_url",
    label: "Enlace del tráiler de YouTube",
    type: "url",
    placeholder: "https://www.youtube.com/watch?v=…",
    maxLength: PLAY_LIMITS.video_avance_url,
  },
];

function PlayEditor({ account }) {
  const { publishPlay } = useTheater();
  const [fields, change, clear] = usePlayDraft(account.id_usuario);
  const [touched, setTouched] = useState({});
  const [serverErrors, setServerErrors] = useState({});
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const cover = useCoverFile();
  const fileInput = useRef(null);
  const [published, setPublished] = useState(null);
  const lock = useRef(false),
    success = useRef(null),
    form = useRef(null);
  const { errors, value } = validatePlay(fields);
  useEffect(() => {
    if (published) success.current?.focus();
  }, [published]);

  function edit(name, v) {
    change(name, v);
    setStatus("");
    setServerErrors((prev) => ({ ...prev, [name]: undefined }));
  }
  async function submit(event) {
    event.preventDefault();
    if (lock.current || cover.loading || cover.error) return;
    const invalid = Object.keys(errors);
    if (invalid.length) {
      setTouched(Object.fromEntries(invalid.map((k) => [k, true])));
      setStatus("Revisa los campos marcados antes de publicar.");
      form.current.elements.namedItem(invalid[0])?.focus();
      return;
    }
    lock.current = true;
    setBusy(true);
    setStatus("");
    setServerErrors({});
    try {
      const work = await publishPlay(
        cover.url ? { ...value, portada: cover.url } : value,
      );
      cover.choose(null);
      clear();
      setTouched({});
      setPublished(work);
    } catch (error) {
      setServerErrors(error.campos || {});
      setStatus(
        error.message ||
          "No se pudo publicar. Tus datos siguen en el formulario.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <section className="container section play-editor">
      <AdminNav />
      <header className="editor-heading">
        <p className="eyebrow">ADMINISTRACIÓN / CARTELERA</p>
        <h1 className="page-title">
          Registrar <em>obra.</em>
        </h1>
        <p>
          Publica la ficha que verá el público. Puedes programar las funciones
          después.
        </p>
      </header>
      {published ? (
        <section className="editor-result" aria-labelledby="published-title">
          <p className="eyebrow">EN CARTELERA</p>
          <h2 id="published-title" ref={success} tabIndex="-1">
            Obra publicada.
          </h2>
          <p>
            <strong>{published.titulo}</strong> ya se puede encontrar por título
            o autor.
          </p>
          <div className="editor-actions">
            <Link className="button gold" to={`/obras/${published.id_obra}`}>
              Ver ficha pública
            </Link>
            <Link
              className="button outline"
              to={`/administracion/obras/${published.id_obra}/funciones/nueva`}
            >
              Programar primera función
            </Link>
            <button
              className="text-button"
              type="button"
              onClick={() => {
                setPublished(null);
                requestAnimationFrame(() =>
                  form.current?.elements.namedItem("titulo")?.focus(),
                );
              }}
            >
              Registrar otra obra
            </button>
          </div>
        </section>
      ) : (
        <div className="editor-layout">
          <form
            className="editor-form"
            ref={form}
            onSubmit={submit}
            aria-label="Ficha de la obra"
            noValidate
            aria-busy={busy}
          >
            <fieldset disabled={busy}>
              <legend>Datos de la obra</legend>
              <p className="editor-hint">Los cinco campos son obligatorios.</p>
              {inputs.map(({ name, label, type = "text", ...rest }) => {
                const problem =
                  serverErrors[name] || (touched[name] && errors[name]);
                const props = {
                  ...rest,
                  id: "obra-" + name,
                  name,
                  required: true,
                  value: fields[name],
                  onChange: (e) => edit(name, e.target.value),
                  onBlur: () => setTouched((p) => ({ ...p, [name]: true })),
                  "aria-invalid": Boolean(problem),
                  "aria-describedby":
                    [
                      problem && name + "-error",
                      name === "sinopsis" && "sinopsis-count",
                    ]
                      .filter(Boolean)
                      .join(" ") || undefined,
                };
                return (
                  <div className="editor-field" key={name}>
                    <label htmlFor={props.id}>{label}</label>
                    {name === "sinopsis" ? (
                      <textarea {...props} rows="4" />
                    ) : (
                      <input {...props} type={type} />
                    )}
                    {name === "sinopsis" && (
                      <small id="sinopsis-count">
                        {fields.sinopsis.length} / {PLAY_LIMITS.sinopsis}{" "}
                        caracteres
                      </small>
                    )}
                    {problem && (
                      <span className="field-error" id={name + "-error"}>
                        {problem}
                      </span>
                    )}
                  </div>
                );
              })}
              <div className="editor-field">
                <label htmlFor="obra-portada">
                  Portada de la obra (opcional)
                </label>
                <input
                  id="obra-portada"
                  ref={fileInput}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  aria-invalid={Boolean(cover.error)}
                  aria-describedby="portada-ayuda portada-estado"
                  onChange={(e) => {
                    cover.choose(e.target.files?.[0]);
                    setStatus("");
                  }}
                />
                <small id="portada-ayuda">
                  Elige un JPG, PNG o WebP de hasta 5 MB. Una imagen vertical
                  queda mejor en cartelera. Sin archivo se usará la portada del
                  teatro.
                </small>
                <span
                  id="portada-estado"
                  role="status"
                  className={cover.error ? "field-error" : "editor-hint"}
                >
                  {cover.error ||
                    (cover.loading
                      ? "Leyendo imagen…"
                      : cover.url
                        ? "Portada seleccionada: " + cover.name
                        : "")}
                </span>
                {cover.name && (
                  <button
                    className="text-button"
                    type="button"
                    onClick={() => {
                      fileInput.current.value = "";
                      cover.choose(null);
                      setStatus("");
                    }}
                  >
                    Quitar imagen
                  </button>
                )}
              </div>
            </fieldset>
            {status && (
              <p className="form-status error" role="alert">
                {status}
              </p>
            )}
            <div className="editor-actions">
              <button
                className="button gold"
                type="submit"
                disabled={busy || cover.loading || Boolean(cover.error)}
              >
                {busy ? "Publicando…" : "Publicar obra"}
              </button>
              <Link className="text-button" to="/administracion">
                Volver al panel
              </Link>
            </div>
          </form>
          <aside
            className="editor-preview"
            aria-label="Vista previa de la ficha"
          >
            <div className={"editor-art" + (cover.url ? " custom-cover" : "")}>
              <img
                src={cover.url || assetUrl("assets/images/portada-teatro.png")}
                alt={cover.url ? "Vista previa de la portada elegida" : ""}
              />
              <span>TEATRO UCB</span>
            </div>
            <div className="editor-preview-copy">
              <p className="eyebrow">VISTA PREVIA</p>
              <h2>{fields.titulo.trim() || "El título de tu obra"}</h2>
              <p className="preview-meta">
                {fields.autor.trim() || "Autor o autora"}
                {!errors.duracion_minutos && ` · ${value.duracion_minutos} min`}
              </p>
              <p>
                {fields.sinopsis.trim() ||
                  "Aquí aparecerá la descripción que leerá el público."}
              </p>
              {value.video_avance_url && (
                <a
                  className="text-button"
                  href={value.video_avance_url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Comprobar tráiler en YouTube ↗
                </a>
              )}
            </div>
          </aside>
        </div>
      )}
    </section>
  );
}
export default function NewPlayPage() {
  usePageNavigation("Registrar obra · Teatro UCB");
  const { account } = useTheater();
  return (
    <AdminOnly>
      <PlayEditor key={account?.id_usuario} account={account} />
    </AdminOnly>
  );
}
