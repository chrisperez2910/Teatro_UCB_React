import { Link } from "react-router-dom";
import { useTheater } from "../TheaterContext.jsx";

export default function AdminOnly({ children }) {
  const { account, useDatabase } = useTheater();
  if (useDatabase && account?.rol === "ADMIN") return children;
  return (
    <section className="container section narrow">
      <p className="eyebrow">ADMINISTRACIÓN</p>
      <h1 className="page-title">Acceso restringido.</h1>
      <p className="dialog-intro">
        {!useDatabase
          ? "La administración está disponible en la versión conectada a PostgreSQL."
          : "Para publicar obras o programar funciones necesitas una cuenta con permiso de administración."}
      </p>
      <Link
        className="button outline"
        to={useDatabase ? "/cuenta" : "/#cartelera"}
      >
        {useDatabase ? "Ir a mi cuenta" : "Volver a la cartelera"}
      </Link>
    </section>
  );
}
