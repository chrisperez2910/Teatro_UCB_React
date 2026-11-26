export const PLAY_LIMITS = Object.freeze({
  titulo: 160,
  autor: 160,
  sinopsis: 1200,
  video_avance_url: 2048,
  minutos: 600,
});
export const EMPTY_PLAY = Object.freeze({
  titulo: "",
  autor: "",
  duracion_minutos: "",
  sinopsis: "",
  video_avance_url: "",
});

export function youtubeVideoId(input) {
  if (typeof input !== "string" || input.length > PLAY_LIMITS.video_avance_url)
    return null;
  try {
    const url = new URL(input.trim());
    if (url.protocol !== "https:" || url.username || url.password || url.port)
      return null;
    let id;
    if (url.hostname === "youtu.be")
      id = /^\/([\w-]{11})\/?$/.exec(url.pathname)?.[1];
    else if (
      ["youtube.com", "www.youtube.com", "m.youtube.com"].includes(url.hostname)
    ) {
      if (url.pathname === "/watch") id = url.searchParams.get("v");
      else
        id = /^\/(?:shorts|embed|live)\/([\w-]{11})\/?$/.exec(
          url.pathname,
        )?.[1];
    } else if (
      ["www.youtube-nocookie.com", "youtube-nocookie.com"].includes(
        url.hostname,
      )
    ) {
      id = /^\/embed\/([\w-]{11})\/?$/.exec(url.pathname)?.[1];
    }
    return typeof id === "string" && /^[\w-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

export function validatePlay(input) {
  const clean = (v) => (typeof v === "string" ? v.trim().normalize("NFC") : "");
  const titulo = clean(input?.titulo).replace(/\s+/g, " ");
  const autor = clean(input?.autor).replace(/\s+/g, " ");
  const sinopsis = clean(input?.sinopsis);
  const raw = input?.duracion_minutos;
  const minutos =
    typeof raw === "number" ||
    (typeof raw === "string" && /^\d+$/.test(raw.trim()))
      ? Number(raw)
      : NaN;
  const id = youtubeVideoId(input?.video_avance_url);
  const errors = {};
  if (!titulo || titulo.length > PLAY_LIMITS.titulo)
    errors.titulo = "Escribe un título de hasta 160 caracteres.";
  if (!autor || autor.length > PLAY_LIMITS.autor)
    errors.autor = "Escribe el nombre del autor (hasta 160 caracteres).";
  if (
    !Number.isInteger(minutos) ||
    minutos < 1 ||
    minutos > PLAY_LIMITS.minutos
  )
    errors.duracion_minutos = "Ingresa entre 1 y 600 minutos, sin decimales.";
  if (sinopsis.length < 10 || sinopsis.length > PLAY_LIMITS.sinopsis)
    errors.sinopsis = "Cuenta de qué trata la obra en 10 a 1200 caracteres.";
  if (!id)
    errors.video_avance_url =
      "Pega el enlace HTTPS de un video de YouTube, no de una lista o un canal.";
  return {
    errors,
    value: {
      titulo,
      autor,
      sinopsis,
      duracion_minutos: minutos,
      video_avance_url: id ? `https://www.youtube.com/watch?v=${id}` : "",
    },
  };
}
