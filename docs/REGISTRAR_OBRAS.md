# Cómo publicar una obra

## Abrir el proyecto

Extrae el ZIP en una carpeta nueva. En VS Code, abre la carpeta que contiene `package.json`. Si ya tenías el teatro en marcha, detén el servidor anterior con **Ctrl + C**. Usa la misma base `teatro_ucb` para mantener tus cuentas y reservas.

En PowerShell:

```powershell
npm.cmd ci
$env:DATABASE_URL = 'postgresql://postgres:TU_CLAVE@localhost:5432/teatro_ucb'
npm.cmd run db:setup
npm.cmd run dev:full
```

Reemplaza `TU_CLAVE` por tu contraseña de PostgreSQL y abre **http://localhost:5173**. `db:setup` prepara los identificadores automáticos a partir de los que ya existen. Puedes ejecutarlo de nuevo: no reinicia el catálogo ni las reservas. Mantén la terminal abierta mientras usas el sitio.

## Registrar y comprobar

1. En **Mi cuenta**, inicia sesión con tu cuenta administradora. En móvil, abre primero el menú de la esquina superior.
2. Entra en **Administrar → Registrar obra**. Escribe el **título**, **autor**, **duración en minutos**, **descripción breve** y el **enlace del tráiler en YouTube**. La vista previa cambia mientras escribes.
3. Usa **Comprobar tráiler en YouTube** para revisar que es el video correcto y que es público. También se aceptan los enlaces cortos que entrega el botón Compartir de YouTube. El portal comprueba el formato; la disponibilidad del video depende de su propietario.
4. Pulsa **Publicar obra → Ver ficha pública**. La ficha ya se puede encontrar en la cartelera por título o por autor. Puedes elegir una portada desde tu computadora (JPG, PNG o WebP, hasta 5 MB) antes de publicar. Revisa la vista previa y usa **Quitar imagen** si quieres cambiarla. Al publicar, la imagen queda en PostgreSQL con la obra; sin archivo se usa la foto del escenario. Si recargas antes de publicar, tendrás que elegir el archivo de nuevo. Si aún no programaste una función, el público puede leer la sinopsis y ver el tráiler, pero no reservar.
5. Para abrir reservas, pulsa **Programar una función** en la ficha (o **Programar primera función** justo después de publicar). Selecciona una sala y una fecha futura en hora de La Paz. El final se calcula con la duración de la obra. No se admiten horarios superpuestos en la misma sala.
6. Abre una ventana privada, entra como espectador y busca la obra. Selecciona la función, reserva una butaca y revisa **Mis reservas**. Puedes recargar la página: los datos se consultan otra vez en PostgreSQL.

**Si no ves “Administrar”:** comprueba que abriste la versión completa en localhost. Si la cuenta aún no tiene el rol, créala primero. Después, en otra terminal PowerShell:

```powershell
$env:DATABASE_URL = 'postgresql://postgres:TU_CLAVE@localhost:5432/teatro_ucb'
npm.cmd run admin:grant -- tu-correo@example.com
```

Recarga la página. Si ya eras administrador en esa misma base, no necesitas repetir el comando.

**Si sales a mitad del formulario:** la misma cuenta puede recuperar el borrador al volver o recargar en esa pestaña, si el navegador permite el almacenamiento de sesión. Al publicar se borra el borrador. Si el servidor devuelve un error, los campos se conservan para corregirlos.

## Qué mostrar en la defensa

Primero registra la obra sin fecha y muestra su ficha desde una segunda ventana. Así se ve la diferencia entre una **obra** (qué se presenta) y una **función** (dónde y cuándo). Después asigna la sala y el horario y reserva una butaca como espectador.

En el código, el formulario está en `src/pages/NewPlayPage.jsx`. La validación de los cinco campos se comparte con la API en `shared/play.js`. El servidor comprueba el rol en cada petición. `POST /api/admin/obras` usa una transacción para guardar la ficha en `obra`, reutilizar o crear el `dramaturgo`, vincularlo en `obra_dramaturgo` y activar el montaje en `produccion`. No se admite registrar dos veces el mismo título con el mismo autor.

Programar una función usa otra transacción: `POST /api/admin/obras/:id/funciones` verifica la sala y el horario, inserta la `funcion` y habilita sus butacas en `funcion_butaca`. La lógica de ambas operaciones está en `server/plays.js`. Las fechas, el catálogo y las reservas publicados no dependen del almacenamiento del navegador.

La edición pública de GitHub Pages muestra el catálogo estático. Para demostrar las altas usa **dev:full** o el [despliegue con Node.js y PostgreSQL](PUBLICAR.md).

## Retirar una obra

En **Administrar → Gestionar obras**, busca el título o autor, pulsa **Retirar obra** y revisa la confirmación. Puedes volver sin aplicar cambios.

El retiro oculta la obra de la cartelera, el carrusel, el archivo público y su ficha. Cancela sus funciones futuras sin reservas y conserva sus autores, imágenes e historial para consultar reservas anteriores y reportes. Es una baja lógica en PostgreSQL: la columna `obra.retirada` pasa a `true`.

Si existen reservas confirmadas para una función futura o en curso, el servidor rechaza el retiro. Tampoco permite retirarla mientras se desarrolla una función. No cancela reservas de espectadores automáticamente. Una obra retirada no permite nuevas funciones ni reprogramaciones. El panel no incluye restauración ni borrado definitivo.

Después de actualizar el código, ejecuta `npm.cmd ci` y, con `DATABASE_URL` configurada, `npm.cmd run db:setup`. Luego inicia `npm.cmd run dev:full`. Las otras pestañas actualizan el estado al recuperar el foco o en su consulta periódica; el servidor comprueba la disponibilidad en cada reserva.
