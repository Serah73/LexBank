# Manual de usuario

[English](user-manual.md) | **Español**

Cómo usar LexBank una vez en marcha (consulta la [Puesta en marcha](../README.es.md#puesta-en-marcha)). Los nombres de botones y páginas son los de la interfaz.

## Contenido

- [Qué hace LexBank](#qué-hace-lexbank)
- [Crear una cuenta e iniciar sesión](#crear-una-cuenta-e-iniciar-sesión)
- [Navegación](#navegación)
- [Importar extractos](#importar-extractos)
- [Movimientos](#movimientos)
- [Corregir una categoría y crear una regla](#corregir-una-categoría-y-crear-una-regla)
- [Aplicar las reglas](#aplicar-las-reglas)
- [Aciertos del motor](#aciertos-del-motor)
- [Reglas](#reglas)
- [Gráficos](#gráficos)
- [Panel de control](#panel-de-control)
- [Cerrar sesión](#cerrar-sesión)
- [Mensajes y qué hacer](#mensajes-y-qué-hacer)

## Qué hace LexBank

Importas los extractos que exportan tus bancos (Ruralvía `.xlsx`, Revolut `.csv`). LexBank pone cada movimiento en un formato común y le asigna una categoría con un conjunto de reglas. Puedes corregir una categoría, convertir la corrección en una regla y ver tus gastos en gráficos. Cada usuario ve solo sus propios datos.

Para probar la aplicación sin datos personales, genera extractos inventados ([Datos de prueba](../README.es.md#datos-de-prueba)).

## Crear una cuenta e iniciar sesión

<img src="images/01-login-page.png" alt="La página de inicio de sesión" width="350">

1. En la página de inicio de sesión, elige "Crear cuenta".
2. Escribe un correo electrónico y una contraseña de 8 a 128 caracteres, y elige "Crear cuenta". El mensaje "Cuenta creada correctamente" lo confirma.
3. Elige "Iniciar sesión" abajo, escribe el mismo correo y contraseña, y elige "Iniciar sesión".

Tras iniciar sesión llegas al [panel de control](#panel-de-control). En el entorno de desarrollo ya existe la cuenta `a@a.com` con la contraseña `12345678` y el formulario viene rellenado.

## Navegación

<img src="images/02-side-menu.png" alt="El menú lateral" width="160">

El menú de la izquierda tiene cuatro páginas: "Panel de control", "Movimientos", "Gráficos" y "Reglas". "Cerrar sesión" está abajo. Si la sesión termina, vuelves a la página de inicio de sesión.

## Importar extractos

<img src="images/03-import-window.png" alt="La ventana de importación" width="500">

1. Ve a "Movimientos" y elige "Importar".
2. Arrastra los ficheros a la ventana, o haz clic en el recuadro para elegirlos. Puedes añadir varios a la vez; solo se aceptan ficheros `.xlsx` y `.csv`. Un fichero que ya está en la lista se ignora y la ventana lo indica.
3. Para quitar un fichero de la lista, usa su botón "Quitar".
4. Elige "Importar" en la ventana. El formato se detecta por la extensión del fichero.

<img src="images/04-result-of-import.png" alt="El resultado de una importación" width="500">

Para cada fichero, la ventana muestra cuántos movimientos fueron "Importados", cuántos "Omitidos por estar ya importados" y las "Filas que no se pudieron leer", con su número de fila y su motivo (fecha, importe o saldo no válido). Importar dos veces el mismo extracto es seguro: un movimiento ya guardado (misma fecha, descripción, importe, saldo y banco) se omite. Cierra la ventana con "Cerrar"; los movimientos nuevos aparecen marcados como "Nueva" en la tabla.

## Movimientos

<img src="images/05-transactions-page.png" alt="La página de movimientos" width="700">

La página lista cada movimiento con su fecha, descripción, importe, banco, categoría y la regla que asignó la categoría (por ejemplo "Gasto con la palabra «MERCADONA»"). Los gastos son negativos y los ingresos son positivos y se resaltan. El número total de movimientos aparece junto al título.

## Corregir una categoría y crear una regla

<img src="images/06-category-selector.png" alt="El selector de categoría de un movimiento" width="160">

<img src="images/07-create-custom-rule.png" alt="El panel para crear una regla" width="380">

1. Abre el selector de la columna "Categoría" y elige la correcta. Se guarda al instante y los aciertos se actualizan.
2. Un panel abajo a la derecha pregunta si se deben categorizar del mismo modo los movimientos que coincidan con el mismo patrón. El patrón se sugiere a partir de la descripción y puedes editarlo.
3. Elige "Crear regla" para guardarla, o "Ahora no" para conservar solo la corrección de ese movimiento.

Cómo funciona un patrón:

| Patrón | Coincide con |
|---|---|
| `bar` | La palabra completa `bar` |
| `bar*` | Una palabra que empieza por `bar` |
| `*bar` | Una palabra que termina en `bar` |
| `*bar*` | Una descripción que contiene `bar` |

Necesita una letra o un número, como mucho 100 caracteres y un `*` solo en los extremos. Las mayúsculas no importan. La regla se aplica a gastos, a ingresos o a cualquier movimiento, según el signo del movimiento corregido.

Si ya existe una regla con el mismo patrón y signo con otra categoría, LexBank pregunta si se reemplaza su categoría ("Reemplazar" o "No reemplazar"). Con el teclado, elige la categoría y pulsa `Enter` para guardarla; `Esc` cierra el panel.

Tras guardar, las reglas se aplican a tus demás movimientos y se muestra el resultado ("Reglas aplicadas: …" o "Regla guardada: ningún otro movimiento coincide…").

## Aplicar las reglas

Elige "Aplicar reglas" en la página de movimientos para volver a categorizar tus movimientos con las reglas actuales. Las categorías que elegiste tú se conservan, y los movimientos que cambian se marcan como "Actualizada". El mensaje indica cuántos cambiaron.

## Aciertos del motor

<img src="images/08-accuracy-cards.png" alt="Las tarjetas de aciertos" width="600">

En la página de movimientos, "Aciertos del motor" muestra el porcentaje de movimientos cuya categoría coincide con la de la regla que el motor les asigna ahora, y una tabla "Por banco" lo muestra para cada banco. Un movimiento sin regla cuenta como fallo. La cifra mejora cuando creas reglas a partir de tus correcciones. No detecta una categoría errónea que nadie corrigió ([detalles](../README.es.md#alcance-y-decisiones-de-diseño)).

## Reglas

<img src="images/09-rules-page.png" alt="La página de reglas" width="700">

"Reglas" lista las reglas que se te aplican, agrupadas por categoría. En cada categoría, gana la primera regla que coincide. Cada regla se muestra con su signo (`−` gasto, `+` ingreso, `±` cualquier movimiento) y su patrón, con `…` donde la palabra puede continuar; pasa el cursor por encima para leer la frase completa. La leyenda sobre la tabla explica los símbolos. Las reglas predefinidas son comunes a todos los usuarios y nunca se modifican: Cuando cambias la categoría de una de ellas, obtienes tu propia copia y la predefinida deja de aplicarse para ti.

## Gráficos

<img src="images/10-charts-page.png" alt="La página de gráficos" width="700">

"Gráficos" muestra todos los gráficos de un año, calculados a partir de tus movimientos:

- "Gasto y ganancia" y "Número de movimientos", por mes.
- "Reparto de gastos" y "Reparto de ganancias", por categoría.
- "Gasto por categoría".
- "Balance mensual" y "Superávit o déficit por mes".
- "Movimientos por categoría".

Arriba, elige el año ("Año") y abre "Filtros" para elegir las categorías y los bancos ("Todas" y "Ninguna" seleccionan o limpian una lista entera). Todos los gráficos y los tres totales (gasto, ganancia y número de movimientos) cambian a la vez. Pasa el cursor por un gráfico, o enfócalo, para leer las cifras exactas. Los puntos del borde derecho saltan a cada gráfico; su nombre se muestra por delante de la barra de controles y del panel que esté abierto.

Los gráficos dejan fuera de las cifras de ingresos y gastos los movimientos entre tus propias cuentas (ahorro e internos). Por defecto, los movimientos internos no están elegidos en el filtro. Los criterios están en el [README](../README.es.md#alcance-y-decisiones-de-diseño).

## Panel de control

<img src="images/11-dashboard-page.png" alt="El panel de control" width="700">

"Panel de control" es la página que ves tras iniciar sesión. Muestra los gráficos que elegiste, en el orden que elegiste, y la elección se guarda en el servidor, así que te sigue a cualquier navegador. Hasta que eliges, muestra "Gasto y ganancia" y "Número de movimientos".

- En cualquier gráfico, el botón de la chincheta ("Añadir al panel" o "Quitar del panel") lo añade al panel o lo quita. También funciona en la página de gráficos.
- En el panel, "Personalizar" te permite primero marcar los gráficos ("Gráficos del panel") y, debajo, cambiar su orden ("Orden en el panel"), arrastrando una fila o con sus botones de subir y bajar. La lista del orden es la que crece con los gráficos que marcas, así que las casillas se quedan donde están.

## Cerrar sesión

Elige "Cerrar sesión" al final del menú.

## Mensajes y qué hacer

| Mensaje | Qué significa |
|---|---|
| "El correo electrónico o la contraseña no son válidos" | Correo o contraseña incorrectos; el mensaje no dice cuál |
| "Ese correo electrónico ya está en uso" | Ya hay una cuenta con ese correo: Inicia sesión |
| "La contraseña debe tener entre 8 y 128 caracteres" | Elige una contraseña más larga o más corta |
| "El formato del fichero no es compatible" | Solo se leen extractos `.xlsx` (Ruralvía) y `.csv` (Revolut) |
| "No se pudo procesar el fichero" | No se pudo leer el fichero: Comprueba que es el extracto exportado por el banco |
| "Ya existe una regla con ese patrón y ese signo" | Cambia el patrón, o reemplaza la categoría de la regla existente cuando se te pregunte |
| "Has alcanzado el máximo de reglas" | Se alcanzó el límite de reglas por usuario |
| "La regla se guardó, pero no se pudo aplicar: usa «Aplicar reglas»" | La regla existe; aplica las reglas a mano |
| "No se pudo …" (otros casos) | El servidor no respondió: Inténtalo de nuevo |
