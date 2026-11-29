import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, it, expect, vi } from "vitest";
import catalog from "../public/data/teatro.json";
vi.mock("../src/services/api.js", () => ({
  useDatabase: true,
  apiRequest: vi.fn(),
}));
import { apiRequest } from "../src/services/api.js";
import App from "../src/App.jsx";
const mount = () =>
  render(
    <MemoryRouter initialEntries={["/administracion/obras/nueva"]}>
      <App />
    </MemoryRouter>,
  );
const values = {
  titulo: "La espera",
  autor: "María Chura",
  duracion_minutos: "55",
  sinopsis: "Dos viajeras esperan frente a una estación vacía.",
  video_avance_url: "https://youtu.be/GM0oy-YTXwc?t=20",
};
let role, tries;
beforeEach(() => {
  role = "ADMIN";
  tries = 0;
  sessionStorage.clear();
  apiRequest.mockReset().mockImplementation(async (path, options = {}) => {
    if (path === "catalog") return structuredClone(catalog);
    if (path === "session")
      return {
        user: { nombre: "Ana", id_usuario: "teatro-1", rol: role },
        state: { reservas: [], inscripciones: [] },
        occupied: [],
        workshopCounts: [],
      };
    if (path === "admin/obras") {
      tries++;
      if (tries === 1) throw new Error("No hay conexión con el servidor.");
      const data = JSON.parse(options.body);
      return {
        obra: {
          id_obra: 95,
          titulo: data.titulo,
          genero: "Teatro",
          imagen: "portada-teatro.png",
          sinopsis: data.sinopsis,
          duracion_minutos: data.duracion_minutos,
          video_avance_url: data.video_avance_url,
        },
        dramaturgo: { id_dramaturgo: 88, nombre_completo: data.autor },
        autoria: { id_obra: 95, id_dramaturgo: 88 },
        produccion: { id_produccion: 94, id_obra: 95, estado: "CARTELERA" },
      };
    }
    throw new Error("Ruta inesperada: " + path);
  });
});
it("no ofrece el formulario a un espectador ni siquiera al entrar por la URL", async () => {
  role = "USUARIO";
  mount();
  expect(await screen.findByText("Acceso restringido.")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Publicar obra" })).toBeNull();
});
it("conserva el borrador y los errores, publica y abre la ficha real sin recargar", async () => {
  const user = userEvent.setup(),
    first = mount();
  await user.click(
    await screen.findByRole("button", { name: "Publicar obra" }),
  );
  expect(document.activeElement.id).toBe("obra-titulo");
  expect(tries).toBe(0);
  for (const [name, value] of Object.entries(values))
    fireEvent.change(first.container.querySelector(`[name="${name}"]`), {
      target: { value },
    });
  first.unmount();
  mount();
  expect((await screen.findByLabelText("Título de la obra")).value).toBe(
    values.titulo,
  );
  await user.click(screen.getByRole("button", { name: "Publicar obra" }));
  expect(
    (await screen.findByText("No hay conexión con el servidor.")).textContent,
  ).toBeTruthy();
  expect(screen.getByLabelText("Autor o autora").value).toBe(values.autor);
  await user.click(screen.getByRole("button", { name: "Publicar obra" }));
  expect(
    await screen.findByRole("heading", { name: "Obra publicada." }),
  ).toBeTruthy();
  expect(sessionStorage.getItem("teatro:obra:borrador:teatro-1")).toBeNull();
  await user.click(screen.getByRole("link", { name: "Ver ficha pública" }));
  expect(
    await screen.findByRole("heading", { name: values.titulo }),
  ).toBeTruthy();
  expect(screen.getByText(/Todavía no hay funciones/)).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "Ver tráiler" }));
  expect(screen.getByTitle("Avance de La espera").getAttribute("src")).toBe(
    "https://www.youtube-nocookie.com/embed/GM0oy-YTXwc",
  );
  await user.click(screen.getByRole("link", { name: /Volver a cartelera/ }));
  fireEvent.change(
    await screen.findByRole("searchbox", { name: "Buscar obra o autor" }),
    { target: { value: "chura" } },
  );
  expect(
    screen.getByRole("heading", { level: 3, name: "La espera" }),
  ).toBeTruthy();
});

it("permite previsualizar y quitar una portada local", async () => {
  const user = userEvent.setup();
  mount();
  const input = await screen.findByLabelText(/Portada de la obra/);
  const file = new File(["imagen de prueba"], "mi-afiche.jpg", {
    type: "image/jpeg",
  });
  await user.upload(input, file);
  expect(
    (
      await screen.findByAltText("Vista previa de la portada elegida")
    ).getAttribute("src"),
  ).toMatch(/^data:image\/jpeg;base64,/);
  await user.click(screen.getByRole("button", { name: "Quitar imagen" }));
  expect(
    screen.queryByAltText("Vista previa de la portada elegida"),
  ).toBeNull();
  expect(input.files.length).toBe(0);
});
