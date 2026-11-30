import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { it, expect, vi } from "vitest";
import catalog from "../public/data/teatro.json";
vi.mock("../src/services/api.js", () => ({
  useDatabase: true,
  apiRequest: vi.fn(),
}));
import { apiRequest } from "../src/services/api.js";
import App from "../src/App.jsx";

it("confirma el retiro y actualiza cartelera y carrusel sin borrar el historial", async () => {
  const session = {
    user: { id_usuario: "admin", rol: "ADMIN", nombre: "Ana" },
    state: { reservas: [], inscripciones: [] },
    occupied: [],
    workshopCounts: [],
    obrasRetiradas: [],
  };
  let calls = 0;
  apiRequest.mockImplementation(async (path) => {
    if (path === "catalog") return structuredClone(catalog);
    if (path === "session") return structuredClone(session);
    if (path === "admin/obras/1/retirar") {
      calls++;
      session.obrasRetiradas = [1];
      return structuredClone(session);
    }
    throw Error(path);
  });
  const user = userEvent.setup();
  render(
    <MemoryRouter initialEntries={["/administracion/obras"]}>
      <App />
    </MemoryRouter>,
  );
  await user.click(
    await screen.findByRole("button", {
      name: "Retirar La casa de Bernarda Alba",
    }),
  );
  await user.click(screen.getByRole("button", { name: "Volver sin retirar" }));
  expect(calls).toBe(0);
  await user.click(
    screen.getByRole("button", { name: "Retirar La casa de Bernarda Alba" }),
  );
  await user.click(screen.getByRole("button", { name: "Confirmar retiro" }));
  expect(await screen.findByText(/Se retiró «La casa/)).toBeTruthy();
  expect(
    screen.queryByRole("button", { name: "Retirar La casa de Bernarda Alba" }),
  ).toBeNull();
  await user.click(
    screen.getByRole("link", { name: "Cartelera", exact: true }),
  );
  expect(
    screen.queryByRole("heading", { name: "La casa de Bernarda Alba" }),
  ).toBeNull();
  expect(
    screen.queryByRole("button", { name: "Mostrar La casa de Bernarda Alba" }),
  ).toBeNull();
});
