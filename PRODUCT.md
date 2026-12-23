# Product

## Platform

web

## Users

Una sola persona: el propio autor, que lleva con cMoni sus finanzas personales en sus dispositivos. La usa sobre todo desde el móvil y sobre la marcha, para apuntar un gasto o un ingreso en el momento en que ocurre; el escritorio es secundario y sirve para revisar con más calma.

## Product Purpose

Registrar ingresos, gastos, ahorro e inversión y saber cómo va el mes. Sustituye a una hoja de cálculo personal (`docs/Finanzas_Personales_v3.xlsx`), de la que vienen las categorías, los bancos y los conceptos.

Al abrirla sin intención de apuntar nada, tiene que responder de un vistazo:
- cuánto queda este mes (lo disponible menos gastos, ahorro e inversión; lo disponible es el sueldo del mes anterior más los otros ingresos del mes);
- en qué se va el dinero (reparto del gasto por categorías);
- cuánto se ahorra e invierte, en el mes y en el año;
- qué cargos fijos vienen (recurrentes pendientes del mes).

Éxito: apuntar un movimiento en segundos con una mano, y que el estado del mes se entienda sin tener que leer una tabla.

## Positioning

Una app de finanzas sin servidor ni cuenta: los datos viven solo en el dispositivo y se copian al Dropbox del propio usuario. No hay sincronización con bancos; todo se apunta a mano, y los movimientos recurrentes (nómina, alquiler, recibos) se definen una vez y se expanden solos cada mes.

## Operating Context

- PWA instalada en el móvil, usable sin conexión; un despliegue llega cuando la app se abre con conexión y avisa con «Hay una versión nueva».
- El año y el mes son la unidad de lectura, heredada de la hoja de cálculo.
- Cada movimiento tiene tipo (ingreso, gasto, ahorro, inversión), categoría, concepto, importe, fecha, banco opcional y notas.
- Un recurrente es una sola serie (periodicidad diaria, semanal, mensual o anual, con multiplicador, fecha de fin opcional y la opción de repetir un rango cada año); se puede editar o borrar una ocurrencia, desde una ocurrencia en adelante, o la serie entera.
- La copia automática a Dropbox es un solo fichero; nunca reemplaza uno que subió otro dispositivo sin preguntar.

## Capabilities and Constraints

- Vue 3 + Tailwind CSS 4 + Chart.js; SQLite en WebAssembly guardado en el navegador. Sin backend, analítica ni llamadas remotas salvo al Dropbox del usuario.
- Solo una pestaña abierta a la vez por navegador; la segunda muestra un mensaje.
- La dirección (https://app.cmoni.workers.dev) no puede cambiar.
- Interfaz solo en castellano, importes en euros con formato es-ES.
- Pantallas: Resumen, Movimientos, Fijos y Más (Bancos, Categorías con sus conceptos y Copia de seguridad).

## Brand Commitments

- El nombre «cMoni» se mantiene. Todo lo demás de la identidad actual (emoji 💰, colores, iconos, estilo) puede cambiar por completo.

## Evidence on Hand

- Datos reales del usuario solo en su dispositivo y en su Dropbox; no se usan en diseños ni capturas compartidas.
- `docs/cmoni_import.json` y la hoja de cálculo contienen datos personales y no están en el repositorio.

## Product Principles

1. Apuntar primero: registrar un movimiento es la acción más frecuente y debe ser la más rápida y alcanzable con el pulgar.
2. El mes de un vistazo: el estado del mes se entiende con una cifra y pocas señales, no leyendo tablas.
3. Los datos son del usuario: nada sale del dispositivo salvo a su propio Dropbox, y la app debe hacer visible que están a salvo.
4. Nunca perder ni falsear datos: ninguna acción cambia más de lo que el usuario cree estar cambiando.
5. Herencia de la hoja: categorías, conceptos y la lectura por meses siguen siendo reconocibles para quien venía del Excel.
