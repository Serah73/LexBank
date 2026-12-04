# LexBank

[English](README.md) | **Español**

Aplicación web que normaliza extractos bancarios españoles heterogéneos en un esquema común y categoriza sus movimientos con un motor de reglas determinista.

> Esta es la traducción del [README en inglés](README.md), que es la versión de referencia. Los ADR, los diagramas y los README del backend y del frontend están solo en inglés.

## Contenido

- [Contexto académico](#contexto-académico)
- [Resumen](#resumen)
- [Objetivos](#objetivos)
- [Alcance y decisiones de diseño](#alcance-y-decisiones-de-diseño)
- [Arquitectura](#arquitectura) (más diagramas en [`docs/diagrams.md`](docs/diagrams.md))
- [Stack tecnológico](#stack-tecnológico)
- [Estructura del repositorio](#estructura-del-repositorio)
- [Puesta en marcha](#puesta-en-marcha)
  - [Requisitos previos](#requisitos-previos)
  - [Opción A: Docker (cualquier sistema operativo)](#opción-a-docker-cualquier-sistema-operativo)
  - [Opción B: Desarrollo local (Windows)](#opción-b-desarrollo-local-windows)
  - [Variables de entorno y cadenas de conexión](#variables-de-entorno-y-cadenas-de-conexión)
  - [Datos de prueba](#datos-de-prueba)
- [Pruebas](#pruebas)
- [Metodología de desarrollo](#metodología-de-desarrollo)
  - [Architecture Decision Records](#architecture-decision-records)
- [Estado del proyecto](#estado-del-proyecto)
- [Licencia](#licencia)

## Contexto académico

| | |
|---|---|
| **Trabajo** | Trabajo Final de Máster (TFM) |
| **Titulación** | Máster en Ingeniería Informática |
| **Universidad** | Universitat Oberta de Catalunya (UOC) |
| **Área** | Desarrollo web |
| **Autor** | José Ramón Rodríguez Hernández ([@Serah73](https://github.com/Serah73)) |

**Título del trabajo:** *Diseño y desarrollo de una aplicación web para la normalización e integración de extractos bancarios españoles heterogéneos y su categorización automática mediante un motor de reglas determinista.*

## Resumen

Los bancos españoles exportan los extractos de cuenta en formatos que difieren en el tipo de fichero, la disposición de las columnas, el nombre de las cabeceras y las convenciones de números y fechas. Esta heterogeneidad dificulta que un hogar revise sus finanzas con una sola herramienta cuando usa varios bancos.

LexBank aborda el problema en dos pasos. Primero, importa los extractos y los normaliza en un esquema común e independiente del banco (fecha, descripción, importe, saldo). Segundo, asigna a cada movimiento una categoría (por ejemplo supermercado, ocio o salud) mediante un motor de reglas determinista basado en palabras clave.

El sistema **no** usa deliberadamente inteligencia artificial ni aprendizaje automático para categorizar. Un motor determinista permite rastrear cada decisión hasta la regla que la produjo, y reproducirla con la misma entrada. Los usuarios pueden corregir las categorías asignadas; esas correcciones refinan el conjunto de reglas y aportan los datos necesarios para medir la precisión del motor.

## Objetivos

1. Importar los extractos exportados por los bancos españoles en los formatos que ofrecen (XLSX, CSV, PDF).
2. Detectar y asignar las cabeceras de cada banco al esquema común, con asignación manual como alternativa.
3. Categorizar los movimientos automáticamente con un motor de reglas determinista.
4. Permitir que los usuarios revisen y corrijan las categorías, y derivar reglas nuevas de esas correcciones.
5. Medir la precisión del motor a partir de las correcciones de los usuarios.

## Alcance y decisiones de diseño

- **Uso previsto:** Uso familiar, ejecutado en local; no está pensado como servicio público.
- **Usuarios:** Varios usuarios con registro mediante correo y contraseña; cada usuario ve solo sus propios datos. No hay roles.
- **Categorías y reglas:** Las categorías predefinidas son comunes a todos los usuarios, y cada usuario podrá crear, renombrar y eliminar las suyas ([ADR-0011](docs/adr/0011-categories-per-user.md), aún sin implementar). Las reglas predefinidas son comunes y nunca se modifican; las reglas que crea un usuario, incluidas las creadas a partir de correcciones, se aplican solo a ese usuario. Cambiar la categoría de una regla predefinida la desactiva para ese usuario y crea su propia copia ([ADR-0010](docs/adr/0010-rules-per-user.md)).
- **Precisión:** Un movimiento cuenta como acierto cuando su categoría coincide con la de la regla que el motor le asigna en ese momento; un movimiento sin regla cuenta como fallo. Por tanto, un movimiento que tiene regla y no ha sido corregido cuenta como acierto, así que una categoría errónea que nadie corrige no se detecta. La cifra mide cuánto concuerdan las reglas actuales con las categorías del usuario, no cuántas veces acertó el motor a la primera: Un fallo desaparece cuando una regla cubre la corrección, lo que ocurre al crear o reemplazar la regla, o bajo demanda. Cada usuario ve la precisión sobre sus propios movimientos, global y por banco. No se desglosa por categoría, porque una corrección mueve el movimiento a otra categoría, y el fallo aparecería lejos de la regla que falló.
- **Gráficos:** Cada movimiento cuenta como ingreso, gasto o movimiento entre cuentas propias del usuario, según su categoría (un importe sin categoría cuenta como ingreso si es positivo y como gasto si es negativo). Los reembolsos reducen el gasto de su categoría. Los movimientos entre cuentas propias (ahorro e internos) quedan fuera de las cifras de ingresos, gastos y reparto, y se muestran aparte en el recuento de movimientos, que a su vez excluye las transferencias y los Bizum, enviados y recibidos. En el reparto de gastos y ganancias, cada categoría aparece en el lado que indica su importe neto. Todos los gráficos se calculan en el navegador a partir de los movimientos mensuales del año, las categorías y los bancos elegidos, de modo que un cambio de filtro actualiza todos a la vez.
- **Gráficos del histórico anual:** El gasto y la ganancia son los importes negativos y positivos de las categorías y bancos elegidos, sumados por separado: No se compensan y no se aplica la clasificación anterior, así que estas cifras pueden diferir de las de los demás gráficos. Por defecto se eligen todas las categorías salvo los movimientos internos.
- **Panel:** La página a la que llega el usuario tras iniciar sesión. Cada usuario elige qué gráficos muestra y en qué orden; la elección se guarda en el servidor, así que le sigue a cualquier navegador. Hasta que el usuario elige, muestra los dos gráficos del histórico anual.
- **Moneda:** Todos los importes están en EUR; no hay soporte multimoneda ni conversión.
- **Idiomas:** La interfaz está disponible en español (por defecto) e inglés. La API devuelve códigos estables, nunca texto para el usuario; el frontend los traduce.
- **Conectividad:** Siempre en línea; no hay modo sin conexión.

## Arquitectura

El backend sigue Clean Architecture ([ADR-0002](docs/adr/0002-clean-architecture.md)). Las dependencias apuntan hacia dentro, de modo que la lógica de normalización y categorización no depende de ningún formato bancario, base de datos ni framework web.

```mermaid
flowchart LR
    Frontend["Frontend (React)"] -->|REST| Api
    Api --> Application
    Api --> Infrastructure
    Infrastructure --> Application
    Application --> Domain
```

| Capa | Responsabilidad |
|---|---|
| Domain | Conceptos de negocio (por ejemplo `Transaction`); no referencia nada. |
| Application | Casos de uso y las interfaces que necesitan (lectores de extractos, repositorios). |
| Infrastructure | Implementaciones de esas interfaces: Lectores de extractos bancarios, persistencia con EF Core. |
| Api | Endpoints REST y raíz de composición. |

## Stack tecnológico

| Área | Tecnologías |
|---|---|
| Backend | ASP.NET Core 8, EF Core 8, SQL Server, ClosedXML |
| Frontend | React 19, TypeScript, Vite, React Router, Tailwind CSS, shadcn/ui, Recharts |
| Pruebas | xUnit (backend), Vitest y React Testing Library (frontend) |
| Herramientas | GitHub Actions, oxlint, Docker Compose |

## Estructura del repositorio

```
src/backend/      Código del backend (un proyecto por capa de la arquitectura)
src/frontend/     Código del frontend
tests/backend/    Pruebas del backend (un proyecto por capa probada)
docs/adr/         Architecture Decision Records
skills/           Skills para agentes de IA (Claude Code) usadas durante el desarrollo
.github/          Flujos de CI y de publicación, plantilla de incidencias
```

## Puesta en marcha

Hay dos formas de ejecutar la aplicación. La opción A solo necesita Docker y funciona en cualquier sistema operativo; la opción B es el entorno de desarrollo y necesita Windows.

### Requisitos previos

| Herramienta | Versión | Necesaria para |
|---|---|---|
| Git | cualquiera reciente | Clonar el repositorio (y Git Bash en Windows, para ejecutar los scripts `.sh`) |
| Docker con Compose | Docker Desktop o Docker Engine con el plugin de Compose | Opción A (las imágenes usadas son `mssql/server:2022-latest`, `dotnet/sdk:8.0`, `dotnet/aspnet:8.0`, `node:24-alpine` y `nginx:alpine`) |
| SDK de .NET | 8.0, fijado en `global.json` (`8.0.100`, avanza a la última banda de funciones 8.0) | Opción B y las pruebas del backend |
| SQL Server LocalDB | el que se instala con Visual Studio o SQL Server Express (solo Windows) | Opción B y las pruebas del backend (ADR-0006) |
| Node.js | 24, indicado en `src/frontend/.nvmrc` | Opción B y las pruebas del frontend |

Frameworks principales: ASP.NET Core 8, EF Core 8, React 19, TypeScript, Vite. Las versiones exactas de los paquetes del frontend están en `src/frontend/package.json`.

```bash
git clone https://github.com/Serah73/LexBank.git
cd LexBank
```

### Opción A: Docker (cualquier sistema operativo)

1. Copia la plantilla del fichero de entorno y fija en él la contraseña de SQL Server:

   ```bash
   cp .env.example .env
   ```

   `SA_PASSWORD` es la contraseña del usuario `sa` de SQL Server. SQL Server rechaza las contraseñas débiles: Usa al menos 8 caracteres con tres de estos cuatro tipos (mayúsculas, minúsculas, dígitos, símbolos), y no uses `$`, porque Docker Compose lo interpretaría como el inicio de una variable. Sin `.env`, `docker compose` se detiene y te indica que lo crees. `.env` está excluido de git.
2. Construye e inicia la base de datos, la API y el frontend:

   ```bash
   docker compose up --build
   ```

   El primer inicio descarga las imágenes y compila el código, y SQL Server necesita unos segundos para estar listo (la API lo espera). Necesita unos 2 GB de memoria para SQL Server. La imagen de SQL Server solo existe para amd64: En una máquina ARM (por ejemplo un Mac con Apple silicon) se ejecuta con emulación y es más lenta.
3. Abre http://localhost:8080, regístrate e inicia sesión. La base de datos empieza vacía; consulta [Datos de prueba](#datos-de-prueba) para importar un extracto.

`docker compose down` detiene los contenedores y conserva los datos; `docker compose down -v` también borra la base de datos y las claves de sesión ([ADR-0012](docs/adr/0012-docker-compose-for-running.md)).

### Opción B: Desarrollo local (Windows)

1. Instala el SDK de .NET 8, SQL Server LocalDB y Node.js 24 (consulta los requisitos previos).
2. Inicia la API; crea por sí sola la base de datos `LexBank` en LocalDB y aplica las migraciones:

   ```bash
   dotnet run --project src/backend/LexBank.Api --launch-profile http
   ```

   Escucha en http://localhost:5236, con Swagger en http://localhost:5236/swagger.
3. En otra terminal, inicia el frontend:

   ```bash
   cd src/frontend
   npm install
   npm run dev
   ```

   Vite muestra la dirección (por defecto http://localhost:5173) y redirige `/api` a la API.

Desde Git Bash, `./run.sh` hace los pasos 2 y 3 en una sola terminal, instala las dependencias del frontend y abre el navegador; Ctrl+C detiene ambos. En desarrollo la API también crea la cuenta `a@a.com` con la contraseña `12345678`, que existe solo en el entorno Development.

### Variables de entorno y cadenas de conexión

La aplicación no tiene otro fichero de configuración que editar: Los valores siguientes son los únicos que cambian entre entornos.

| Nombre | Dónde | Valor |
|---|---|---|
| `SA_PASSWORD` | `.env` (solo Docker) | Contraseña del usuario `sa` de SQL Server; `docker-compose.yml` la pasa al servicio `db` y a la cadena de conexión de la API |
| `ConnectionStrings__LexBank` | Entorno del contenedor `api`, fijado por `docker-compose.yml` | `Server=db;Database=LexBank;User Id=sa;Password=<SA_PASSWORD>;TrustServerCertificate=True` |
| `ConnectionStrings:LexBank` | `src/backend/LexBank.Api/appsettings.Development.json` (desarrollo local) | `Server=(localdb)\MSSQLLocalDB;Database=LexBank;Integrated Security=true` |
| `ASPNETCORE_ENVIRONMENT` | Perfiles de lanzamiento (`Development`); no se fija en Docker, así que los contenedores se ejecutan en `Production` | `Development` activa Swagger y la cuenta `a@a.com` |
| `ASPNETCORE_URLS` | Entorno del contenedor `api` | `http://+:8080` |

Las pruebas de base de datos crean sus propias bases en LocalDB y no usan esta configuración.

### Datos de prueba

La aplicación arranca sin movimientos, para poder probar la importación desde cero. Para obtener extractos que importar sin usar datos personales, genera extractos inventados (Git Bash):

```bash
./generate-statement.sh --bank ruralvia            # un .xlsx con el formato de Ruralvía
./generate-statement.sh --bank revolut --seed 42   # un .csv con el formato de Revolut; la misma semilla da los mismos importes
./generate-statement.sh --help                     # todas las opciones
```

Cada fichero cubre 80 días con al menos 80 movimientos y se escribe en `data/`; nunca se reemplaza un fichero existente. Después inicia sesión, abre la página de movimientos e importa el fichero: El motor categoriza los movimientos, y los gráficos y el panel se rellenan. `data/` está excluido de git: Mantén los extractos reales fuera del repositorio y usa solo los generados en cualquier cosa que se comparta.

Instrucciones detalladas de cada parte (en inglés):

- [Backend](src/backend/README.md): Ejecución de la API, base de datos, migraciones y pruebas.
- [Frontend](src/frontend/README.md): Servidor de desarrollo, pruebas y compilación.
- [Manual de usuario](docs/user-manual.es.md): Cómo usar la aplicación, página por página ([English](docs/user-manual.md)).
- [Diagramas y especificación de la API](docs/diagrams.md): Diagramas entidad-relación, de componentes, de secuencia y de despliegue, y el fichero OpenAPI.

## Pruebas

Ejecútalas desde la raíz del repositorio; las pruebas del backend necesitan Windows con LocalDB, porque se ejecutan contra un SQL Server real en lugar de un proveedor en memoria (ADR-0006). Las mismas comprobaciones se ejecutan en GitHub Actions en cada pull request hacia `main` ([ADR-0003](docs/adr/0003-branching-ci-release.md)).

| Comando | Qué ejecuta |
|---|---|
| `dotnet test` | Todas las pruebas del backend (xUnit), descritas abajo |
| `cd src/frontend && npm test` | Todas las pruebas del frontend (Vitest, React Testing Library, jsdom) |
| `cd src/frontend && npm run check` | Linter, pruebas del frontend y compilación de producción |

| Nivel | Proyecto o carpeta | Qué cubre |
|---|---|---|
| Unitarias | `tests/backend/LexBank.Domain.Tests` | Lógica de dominio: El motor de categorización, reglas, movimientos, precisión, histórico y usuarios |
| Integración | `tests/backend/LexBank.Infrastructure.Tests` | Los lectores de Ruralvía y Revolut contra ficheros de ejemplo, los repositorios de EF Core contra una base de datos real, las reglas sembradas y el generador de hashes de contraseña |
| Integración (de extremo a extremo sobre HTTP) | `tests/backend/LexBank.Api.Tests` | Los endpoints con la API alojada en memoria y una base de datos real: Registro y sesión, extractos, reglas, histórico, gráficos del panel |
| Interfaz | `src/frontend/src/*.test.tsx` y `*.test.ts` | Las pantallas renderizadas con un `fetch` sustituido: Registro, inicio y cierre de sesión, la página de movimientos y su importación, el panel, los gráficos, la página de reglas y los datos de los gráficos |

Las pruebas de base de datos crean cada una una base con nombre único y la eliminan al terminar, así que nunca tocan la base de desarrollo. Hay más detalle en los README del [backend](src/backend/README.md#tests) y del [frontend](src/frontend/README.md#tests).

## Metodología de desarrollo

- **Entrega incremental:** El trabajo se divide en historias de usuario que atraviesan todas las capas (datos, backend e interfaz de usuario), cada una aportando valor por sí sola.
- **Desarrollo guiado por pruebas (TDD):** El código de producción se escribe solo para satisfacer una prueba que antes fallaba (rojo, verde, refactor).
- **Architecture Decision Records:** Las decisiones técnicas relevantes, con su contexto, alternativas y consecuencias, se registran en [`docs/adr`](docs/adr).
- **Ramas e integración continua:** El trabajo se hace en `develop`; `main` solo recibe cambios mediante pull requests, que compilan y prueban el backend y comprueban el frontend ([ADR-0003](docs/adr/0003-branching-ci-release.md)).
- **Desarrollo asistido por IA:** Claude Code se usa como asistente de programación en pareja, bajo la dirección y revisión del autor. Todas las decisiones de arquitectura, diseño de datos y lógica de negocio son del autor y constan en las ADR; el autor revisó cada cambio y realizó todos los commits, y la memoria del TFM está redactada por el autor. El texto en inglés del repositorio (comentarios del código, documentación y ADR) se redactó con ayuda de la IA, ya que el autor no tiene ese nivel de inglés. El producto en sí no usa IA/ML. Las skills que definen ese flujo (`backlog`, `story`, `pair`, `update-docs`) se publican en [`skills/`](skills) por transparencia.

### Architecture Decision Records

| ADR | Decisión |
|---|---|
| [0001](docs/adr/0001-monorepo.md) | Usar un monorepo para backend y frontend |
| [0002](docs/adr/0002-clean-architecture.md) | Usar Clean Architecture en el backend |
| [0003](docs/adr/0003-branching-ci-release.md) | Ramas, CI y flujo de publicación |
| [0004](docs/adr/0004-closedxml-for-xlsx.md) | Usar ClosedXML para leer extractos XLSX |
| [0005](docs/adr/0005-vitest-for-frontend-tests.md) | Usar Vitest para las pruebas del frontend |
| [0006](docs/adr/0006-localdb-for-database-tests.md) | Probar la capa de base de datos contra SQL Server LocalDB |
| [0007](docs/adr/0007-cookie-authentication.md) | Autenticación por cookie |
| [0008](docs/adr/0008-react-router-for-navigation.md) | Usar React Router para la navegación |
| [0009](docs/adr/0009-tailwind-and-shadcn-for-styling.md) | Usar Tailwind CSS y shadcn/ui para los estilos |
| [0010](docs/adr/0010-rules-per-user.md) | Reglas por usuario |
| [0011](docs/adr/0011-categories-per-user.md) | Categorías por usuario |
| [0012](docs/adr/0012-docker-compose-for-running.md) | Ejecutar la aplicación con Docker Compose |

## Estado del proyecto

El proyecto está en desarrollo activo.

| Capacidad | Estado |
|---|---|
| Importación de extractos XLSX (Ruralvía) y CSV (Revolut) al esquema común | Implementado |
| Informe de las filas que no se pudieron leer, con su motivo | Implementado |
| Persistencia de los movimientos importados | Implementado |
| Omisión de los movimientos que ya estaban importados | Implementado |
| Importación de varios extractos a la vez desde una ventana de importación, con arrastrar y soltar | Implementado |
| Registro de usuarios con correo y contraseña | Implementado |
| Inicio de sesión con correo y contraseña; cada usuario ve solo sus datos | Implementado |
| Cierre de sesión | Implementado |
| Detección de la fila de cabecera y de las columnas por el nombre de la cabecera | Implementado |
| Banco de origen guardado en cada movimiento y mostrado en la lista | Implementado |
| Asignación manual de cabeceras y selección de banco | Planificado |
| Importación de PDF | Planificado |
| Categorización automática de los movimientos al importar, con un conjunto de reglas sembrado | Implementado |
| Visualización de la regla que asignó cada categoría | Implementado |
| Corrección de la categoría de un movimiento | Implementado |
| Creación de una regla a partir de una corrección | Implementado |
| Sustitución de la categoría de una regla existente | Implementado |
| Reglas por usuario, sobre las predefinidas comunes | Implementado |
| Restauración de una regla predefinida que fue sustituida | Planificado |
| Aplicación de las reglas actuales a los movimientos guardados, a mano o justo tras crear o sustituir una regla, conservando las correcciones del usuario y resaltando las que cambian | Implementado |
| Visualización de las reglas, agrupadas por categoría y ordenadas por cuál gana primero | Implementado |
| Edición y borrado de reglas | Planificado |
| Medición de la precisión del motor de categorización, global y por banco | Implementado |
| Página de gráficos: Reparto de gastos y ganancias, gasto por categoría, saldo mensual, recuento de movimientos e histórico anual, todos filtrados por año, categoría y banco | Implementado |
| Panel con los gráficos elegidos y ordenados por cada usuario, como página tras iniciar sesión | Implementado |
| Interfaz de usuario en español e inglés | Planificado (por ahora solo español) |
| Diseño visual de escritorio con tema oscuro | Implementado |
| Tema claro y selector de tema | Planificado |
| Ejecución de toda la aplicación con Docker Compose | Implementado |

## Licencia

Este proyecto se distribuye bajo la licencia [Creative Commons Atribución-NoComercial-CompartirIgual 4.0 Internacional](LICENSE) (CC BY-NC-SA 4.0).

El código de terceros con licencia MIT se reconoce en [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
