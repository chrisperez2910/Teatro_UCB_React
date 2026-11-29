import { useEffect, useRef, useState } from "react";
import { COVER_BYTES, COVER_TYPES } from "../../shared/cover.js";

const empty = { url: "", name: "", loading: false, error: "" };
export function useCoverFile() {
  const [state, setState] = useState(empty);
  const reader = useRef(null);
  function stop() {
    if (reader.current) {
      reader.current.onload = reader.current.onerror = null;
      reader.current.abort();
      reader.current = null;
    }
  }
  useEffect(() => stop, []);
  function choose(file) {
    stop();
    if (!file) {
      setState(empty);
      return;
    }
    const error = !COVER_TYPES.includes(file.type)
      ? "Selecciona una imagen JPG, PNG o WebP."
      : !file.size || file.size > COVER_BYTES
        ? "La imagen debe pesar entre 1 byte y 5 MB."
        : "";
    if (error) {
      setState({ ...empty, name: file.name, error });
      return;
    }
    const task = new FileReader();
    reader.current = task;
    setState({ ...empty, name: file.name, loading: true });
    task.onload = () =>
      setState({ ...empty, name: file.name, url: task.result });
    task.onerror = () =>
      setState({
        ...empty,
        name: file.name,
        error: "No pudimos abrir la imagen. Selecciónala otra vez.",
      });
    task.readAsDataURL(file);
  }
  return { ...state, choose };
}
