import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useEffect,
  useState,
} from "react";
import { useDatabase, apiRequest } from "./services/api.js";
import { fetchCatalog } from "./services/catalog.js";
import { LoadingState, ErrorState } from "./components/RequestState.jsx";
import { usePersistentState } from "./hooks/usePersistentState.js";
import { buildReservation, buildEnrollment } from "./services/theater.js";
const Context = createContext(null);
export function TheaterProvider({ catalog: initialCatalog, children }) {
  const [catalog, setCatalog] = useState(initialCatalog);
  const local = usePersistentState(catalog);
  const { updateState, warning } = local;
  const [remote, setRemote] = useState({
    status: "loading",
    data: null,
    error: "",
  });
  const [revision, setRevision] = useState(0);
  const [syncError, setSyncError] = useState("");
  // Una sola consulta en vuelo. Las respuestas antiguas no pisan una reserva recién confirmada.
  useEffect(() => {
    if (!useDatabase || remote.status !== "success") return;
    let active = true,
      pending = false;
    const refresh = async () => {
      if (pending || document.visibilityState === "hidden") return;
      pending = true;
      try {
        const data = await apiRequest("session");
        if (active) {
          setRemote({ status: "success", data, error: "" });
          setSyncError("");
        }
      } catch {
        if (active)
          setSyncError(
            "No pudimos actualizar la disponibilidad. Revisa tu conexión; cada reserva se valida al confirmar.",
          );
      } finally {
        pending = false;
      }
    };
    const timer = setInterval(refresh, 10000);
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [remote]);
  useEffect(() => {
    if (!useDatabase) return;
    let active = true;
    apiRequest("session")
      .then((data) => {
        if (active) setRemote({ status: "success", data, error: "" });
      })
      .catch((error) => {
        if (active)
          setRemote({ status: "error", data: null, error: error.message });
      });
    return () => {
      active = false;
    };
  }, [revision]);
  // Una pestaña abierta también descubre las obras que publicó otro administrador.
  useEffect(() => {
    const last = remote.data?.ultimaObra;
    if (!useDatabase || !last) return;
    if (
      catalog.obras.some((o) => o.id_obra === last) &&
      !(remote.data.totalObras > catalog.obras.length)
    )
      return;
    const controller = new AbortController();
    fetchCatalog(controller.signal)
      .then((fresh) => {
        if (!controller.signal.aborted) setCatalog(fresh);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setSyncError(
            "No se pudo actualizar la cartelera. Volveremos a intentarlo.",
          );
      });
    return () => controller.abort();
  }, [remote.data, catalog]);
  const publishPlay = useCallback(async (fields) => {
    const saved = await apiRequest("admin/obras", {
      method: "POST",
      body: JSON.stringify(fields),
    });
    const { obra, dramaturgo, autoria, produccion } = saved;
    setCatalog((prev) => ({
      ...prev,
      obras: [...prev.obras.filter((o) => o.id_obra !== obra.id_obra), obra],
      dramaturgos: [
        ...prev.dramaturgos.filter(
          (d) => d.id_dramaturgo !== dramaturgo.id_dramaturgo,
        ),
        dramaturgo,
      ],
      obraDramaturgo: [
        ...prev.obraDramaturgo.filter(
          (od) =>
            !(
              od.id_obra === autoria.id_obra &&
              od.id_dramaturgo === autoria.id_dramaturgo
            ),
        ),
        autoria,
      ],
      producciones: [
        ...prev.producciones.filter(
          (p) => p.id_produccion !== produccion.id_produccion,
        ),
        produccion,
      ],
    }));
    return obra;
  }, []);
  const schedulePerformance = useCallback(
    async (id, fields) => {
      const { funcion, butacas } = await apiRequest(
        `admin/obras/${id}/funciones`,
        { method: "POST", body: JSON.stringify(fields) },
      );
      setRemote((prev) => ({
        ...prev,
        data: {
          ...prev.data,
          funciones: [
            ...(prev.data.funciones ?? catalog.funciones).filter(
              (f) => f.id_funcion !== funcion.id_funcion,
            ),
            funcion,
          ],
          funcionButaca: [
            ...(prev.data.funcionButaca ?? catalog.funcionButaca).filter(
              (b) => b.id_funcion !== funcion.id_funcion,
            ),
            ...butacas,
          ],
        },
      }));
      return funcion;
    },
    [catalog],
  );
  const retireWork = useCallback(async (id) => {
    const data = await apiRequest(`admin/obras/${id}/retirar`, {
      method: "POST",
    });
    setRemote({ status: "success", data, error: "" });
  }, []);
  const state = useDatabase ? remote.data?.state || local.state : local.state;
  const activeCatalog =
    useDatabase && remote.data
      ? {
          ...catalog,
          obras: catalog.obras.map((w) => ({
            ...w,
            retirada: remote.data.obrasRetiradas
              ? remote.data.obrasRetiradas.includes(w.id_obra)
              : w.retirada,
          })),
          funciones: (remote.data.funciones || catalog.funciones).filter((f) =>
            catalog.producciones.some(
              (p) => p.id_produccion === f.id_produccion,
            ),
          ),
          reservaButacaEjemplo: remote.data.occupied,
          workshopCounts: remote.data.workshopCounts,
          funcionButaca: remote.data.funcionButaca || catalog.funcionButaca,
        }
      : catalog;
  const reload = () => setRevision((v) => v + 1);
  const account = useDatabase ? remote.data?.user : null;
  const authenticate = useCallback(
    (action, values) =>
      apiRequest(`auth/${action}`, {
        method: "POST",
        body: JSON.stringify(values),
      }).then((data) => {
        setRemote({ status: "success", data, error: "" });
        return data.user;
      }),
    [],
  );
  const logout = useCallback(
    () =>
      apiRequest("auth/logout", { method: "POST" }).then((data) =>
        setRemote({ status: "success", data, error: "" }),
      ),
    [],
  );
  const reserve = useCallback(
    (id, seats, values) => {
      if (useDatabase)
        return apiRequest("reservas", {
          method: "POST",
          body: JSON.stringify({ id_funcion: id, butacas: seats, ...values }),
        }).then((result) => {
          setRemote({ status: "success", data: result, error: "" });
          return { ...result.reservation, butacas: seats };
        });
      let reservation;
      updateState((previous) => {
        reservation = buildReservation(catalog, previous, id, seats, values);
        return { ...previous, reservas: [...previous.reservas, reservation] };
      });
      return reservation;
    },
    [catalog, updateState],
  );
  const cancelReservation = useCallback(
    (id) =>
      useDatabase
        ? apiRequest(`reservas/${id}/cancel`, { method: "POST" }).then(
            (result) => {
              setRemote({ status: "success", data: result, error: "" });
            },
          )
        : updateState((previous) => ({
            ...previous,
            reservas: previous.reservas.map((r) =>
              r.id_reserva === id ? { ...r, estado: "CANCELADA" } : r,
            ),
          })),
    [updateState],
  );
  const enroll = useCallback(
    (id, values) =>
      useDatabase
        ? apiRequest("inscripciones", {
            method: "POST",
            body: JSON.stringify({ id_taller: id, ...values }),
          }).then((result) => {
            setRemote({ status: "success", data: result, error: "" });
          })
        : updateState((previous) => ({
            ...previous,
            inscripciones: [
              ...previous.inscripciones,
              buildEnrollment(catalog, previous, id, values),
            ],
          })),
    [catalog, updateState],
  );
  const value = useMemo(
    () => ({
      catalog: activeCatalog,
      state,
      reserve,
      cancelReservation,
      enroll,
      warning: useDatabase ? syncError : warning,
      account,
      useDatabase,
      publishPlay,
      retireWork,
      schedulePerformance,
      authenticate,
      logout,
    }),
    [
      activeCatalog,
      syncError,
      state,
      reserve,
      cancelReservation,
      enroll,
      warning,
      account,
      publishPlay,
      retireWork,
      schedulePerformance,
      authenticate,
      logout,
    ],
  );
  if (useDatabase && remote.status === "loading") return <LoadingState />;
  if (useDatabase && remote.status === "error")
    return (
      <ErrorState
        message={`No se pudo conectar con la base de datos: ${remote.error}`}
        onRetry={reload}
      />
    );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useTheater() {
  const c = useContext(Context);
  if (!c) throw new Error("Falta TheaterProvider.");
  return c;
}
