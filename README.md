# Calendario de Adviento del Delito · 2026

Aplicación estática, adaptable a móvil y escritorio. Incluye un pueblo navideño con 24 ventanas, apertura animada con bisagras, desbloqueo por fecha de Madrid y un panel editorial privado respaldado por Supabase.

## Incluido

- 24 ventanas en una cuadrícula con estética de pueblo navideño.
- Ventanas bloqueadas hasta el día correspondiente en la zona horaria Europe/Madrid.
- Apertura 3D de cada puerta antes de mostrar la publicación.
- Hasta dos publicaciones por día.
- Categorías diferenciadas: información, investigación abierta, alegación/denuncia y nota satírica/editorial.
- Fechas separadas de publicación y de los hechos cuando no coinciden.
- Enlaces a fuentes y fotografía opcional por publicación.
- Panel privado con login, borradores, aprobación/publicación, edición y eliminación.
- Las publicaciones en borrador no son visibles para el público.
- Políticas RLS para separar lectura pública y administración.
- Fotografías reducidas y recodificadas en el navegador como JPEG, eliminando metadatos EXIF del archivo generado.

La nota aprobada del día 1 se incluye en el script SQL inicial y como vista previa mientras Supabase no esté configurado.

## 1. Activar GitHub Pages

1. Abre el repositorio en GitHub.
2. Entra en **Settings → Pages**.
3. En **Build and deployment**, selecciona **Source: GitHub Actions**.
4. Abre **Actions** y comprueba que el workflow Deploy static calendar to GitHub Pages se ejecuta. También puedes lanzarlo manualmente desde la pestaña Actions.
5. Cuando termine correctamente, GitHub mostrará la URL pública en **Settings → Pages**.

El workflow publica los archivos de la raíz del repositorio. Los siguientes commits actualizan la web automáticamente.

## 2. Crear el proyecto Supabase

1. Crea un proyecto en Supabase (puede usar un correo distinto al de GitHub).
2. Abre **SQL Editor → New query**.
3. Copia y ejecuta todo el archivo supabase/schema.sql.

El script crea las tablas stories y profiles, activa Row Level Security, limita la lectura pública a publicaciones aprobadas, permite las operaciones de administración solo al rol admin, crea el bucket de imágenes e inserta el contenido aprobado del día 1.

## 3. Crear el usuario administrador

1. En Supabase, entra en **Authentication → Users** y crea/invita tu usuario.
2. Desactiva los registros públicos en **Authentication → Settings**.
3. Copia el UUID del usuario administrador.
4. En SQL Editor, sustituye UUID_DEL_ADMIN por ese UUID y ejecuta:

    insert into public.profiles (id, role)
    values ('UUID_DEL_ADMIN', 'admin')
    on conflict (id) do update set role = 'admin';

El correo se usa para autenticar en Supabase. No se guarda en las publicaciones ni se muestra a los visitantes del calendario.

## 4. Conectar Supabase al frontend

En Supabase, abre **Project Settings → API** (o **API Keys**) y copia el Project URL y la clave pública publishable.

Edita config.js en GitHub:

    window.CALENDAR_CONFIG = {
      SUPABASE_URL: "https://TU-PROYECTO.supabase.co",
      SUPABASE_PUBLISHABLE_KEY: "sb_publishable_…"
    };

Guarda el cambio en la rama main. El workflow volverá a publicar el sitio.

**Importante:** la clave publishable está diseñada para utilizarse en frontend y está limitada por las políticas RLS. Nunca pongas la clave service_role, contraseñas ni tokens privados en config.js o en GitHub.

En **Authentication → URL Configuration**, añade la URL de GitHub Pages a las redirect URLs permitidas para el proyecto Supabase.

## 5. Uso del calendario y del panel

- Los visitantes abren la URL pública, sin crear una cuenta.
- Para administración, pulsa **Acceso editorial**.
- Inicia sesión con el usuario administrador de Supabase.
- Selecciona día y posición 1 o 2, clasificación, titular, descripción, fuente, fechas y fotografía.
- **Guardar borrador** almacena el contenido sin hacerlo público.
- **Aprobar y publicar** hace que el contenido aparezca en la ventana correspondiente.
- La ficha pública distingue fecha de publicación y fecha de los hechos.
- Las investigaciones y alegaciones incluyen aclaraciones para no presentarlas como condenas o hechos probados.

## Seguridad y privacidad

- El frontend nunca utiliza la clave service_role.
- El calendario público no consulta ni muestra correos, nombres de usuario, teléfonos o perfiles.
- Los permisos de base de datos se aplican mediante RLS; ocultar botones en el navegador no es el mecanismo de seguridad.
- Solo una fila de profiles con rol admin permite crear, cambiar o borrar publicaciones.
- El bucket contiene imágenes públicas para poder mostrarlas a visitantes; las operaciones de subida y borrado requieren rol admin.
- Las imágenes se vuelven a codificar en el navegador antes de subirlas para descartar EXIF; utiliza imágenes que tengas derecho a publicar.
- El repositorio es público actualmente. No subas secretos, documentos privados ni datos personales.

## Nota editorial

Una investigación abierta no equivale a una condena; una alegación o denuncia no es un hecho probado. Verifica los enlaces, las fechas y el estado procesal antes de aprobar cada publicación. Las notas satíricas se identificarán expresamente como tales.


## Cadencia editorial diaria

La revisión y actualización de las noticias se realizará cada día a las **14:00 (Europe/Madrid)**. Las propuestas se contrastarán y se someterán a aprobación editorial antes de publicarse; el calendario no publica noticias automáticamente por el mero hecho de llegar esa hora.


## Publicaciones gestionadas desde este chat

Las noticias que se aprueban expresamente en ChatGPT se almacenan en el archivo stories.json y se cargan en el calendario público junto con las publicaciones creadas desde el panel de Supabase. También aparecen en el panel editorial identificadas como **Gestión desde este chat**; son de solo lectura desde el panel. Para corregirlas, retirarlas o sustituirlas, el usuario lo solicita en esta conversación y el cambio se realiza en GitHub. Cada commit vuelve a desplegar la web mediante GitHub Pages.

La revisión diaria está programada a las **14:00 (Europe/Madrid)** en esta misma conversación. La automatización propone las noticias y espera una aprobación expresa; no publica por sí sola.
