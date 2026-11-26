import { useEffect, useState } from "react";
import { EMPTY_PLAY } from "../../shared/play.js";

// Se conserva en esta pestaña y únicamente bajo la cuenta que lo escribió.
export function usePlayDraft(userId) {
  const key = `teatro:obra:borrador:${userId}`;
  const [fields, setFields] = useState(() => {
    try {
      const stored = JSON.parse(sessionStorage.getItem(key));
      return Object.fromEntries(
        Object.keys(EMPTY_PLAY).map((name) => [
          name,
          typeof stored?.[name] === "string" ? stored[name] : "",
        ]),
      );
    } catch {
      return { ...EMPTY_PLAY };
    }
  });
  useEffect(() => {
    try {
      if (Object.values(fields).some(Boolean))
        sessionStorage.setItem(key, JSON.stringify(fields));
      else sessionStorage.removeItem(key);
    } catch {
      /* El formulario funciona aunque el navegador no permita guardar el borrador. */
    }
  }, [fields, key]);
  return [
    fields,
    (name, value) => setFields((v) => ({ ...v, [name]: value })),
    () => setFields({ ...EMPTY_PLAY }),
  ];
}
