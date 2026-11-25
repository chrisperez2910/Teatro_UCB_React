# Diseño adaptable y formularios de talleres

## Instalar

Detén el servidor anterior, extrae esta versión y abre la carpeta en VS Code. Conserva una copia de tu base de datos antes de actualizar.

```powershell
npm.cmd ci
$env:DATABASE_URL = 'postgresql://postgres:TU_CLAVE@localhost:5432/teatro_ucb'
npm.cmd run db:setup
npm.cmd run dev:full
```

Abre http://localhost:5173. Las cuentas y roles existentes se conservan.

## Talleres

Los dos talleres reciben inscripciones con nombre completo y correo. Para guardarlas hay que iniciar sesión y ejecutar el portal conectado a PostgreSQL. El servidor valida los datos, el cupo y los correos repetidos. La confirmación en pantalla aparece después de guardar en la base.

La migración abre las convocatorias iniciales vencidas y deja su calendario por confirmar. No cambia fechas futuras que ya hayas establecido. Se ejecuta una sola vez y conserva las inscripciones anteriores. Cuando definas las fechas, puedes completar `fecha_inicio`, `fecha_fin`, `fecha_limite_inscripcion` y `horario` en `taller`. Una fecha límite vacía permite inscribirse hasta agotar cupos; `estado='CERRADO'` cierra la convocatoria.

En GitHub Pages se pueden abrir y completar los formularios, pero guardar requiere el servidor. No se muestra una inscripción exitosa si no existe conexión.

## Confirmación por correo

EmailJS todavía no está activado para los talleres. El punto de integración es la operación `enroll` de `server/index.js`, después de confirmar la transacción. La plantilla necesitará nombre, correo y título del taller. Las credenciales se configurarán en el servidor. Un error de correo no debería deshacer una inscripción ya guardada ni crear una segunda inscripción al reintentar.

## Diseño

`src/styles/responsive.css` ajusta portada, navegación, tarjetas, formularios, butacas, administración y reportes. El menú permanece desplegable hasta 1279 px. En pantallas grandes se limita la anchura de lectura; en móviles los controles se distribuyen en varias filas. El pie de la imagen de portada ocupa su propio espacio y no se cruza con la temporada.

Se revisó la portada en navegador con contenedores de 320, 390, 768, 1024, 1366, 1920 y 2560 px, sin desbordamiento horizontal de la página principal. Esto no sustituye una prueba en cada dispositivo físico. Las tablas de reportes conservan desplazamiento horizontal dentro de su propia región.

## Publicar

El ZIP incluye `cambios-teatro.bundle` con los commits anteriores y los nuevos. Sigue `PUBLICAR.md` para importarlo a tu clon y actualizar Pages. Si tu rama tiene commits nuevos propios y el merge no puede avanzar directamente, integra los cambios antes de publicar; no fuerces el push.
