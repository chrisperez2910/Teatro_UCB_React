import { expect, it } from "vitest";
import { EMPTY_PLAY, validatePlay, youtubeVideoId } from "../shared/play.js";

it("extrae el mismo video desde enlaces largos, cortos, Shorts e inserciones", () => {
  const id = "GM0oy-YTXwc";
  for (const url of [
    `https://www.youtube.com/watch?v=${id}&t=80`,
    `https://youtu.be/${id}?si=compartir`,
    `https://m.youtube.com/shorts/${id}`,
    `https://youtube.com/live/${id}`,
    `https://www.youtube-nocookie.com/embed/${id}`,
  ])
    expect(youtubeVideoId(url)).toBe(id);
  for (const url of [
    "https://www.youtube.com/playlist?list=123",
    "https://youtube.com/@teatro",
    "https://youtu.be/corto",
    `https://youtube.com.example.org/watch?v=${id}`,
    `https://user@youtube.com/watch?v=${id}`,
    `http://youtu.be/${id}`,
    `https://otro.invalid/${id}`,
  ])
    expect(youtubeVideoId(url)).toBeNull();
});

it("valida los cinco campos sin convertir vacíos, fracciones ni booleanos en minutos", () => {
  expect(Object.keys(validatePlay(EMPTY_PLAY).errors).sort()).toEqual(
    Object.keys(EMPTY_PLAY).sort(),
  );
  for (const minutes of ["", " ", "85.5", 0, false, -3, 601, Infinity]) {
    expect(
      validatePlay({ duracion_minutos: minutes }).errors.duracion_minutos,
    ).toBeTruthy();
  }
  const { value, errors } = validatePlay({
    titulo: "  El  viaje ",
    autor: "Ana  Pérez ",
    duracion_minutos: "85",
    sinopsis: " Un viaje por el altiplano. ",
    video_avance_url: "https://youtu.be/GM0oy-YTXwc?t=3",
  });
  expect(errors).toEqual({});
  expect(value).toMatchObject({
    titulo: "El viaje",
    autor: "Ana Pérez",
    duracion_minutos: 85,
    video_avance_url: "https://www.youtube.com/watch?v=GM0oy-YTXwc",
  });
});
