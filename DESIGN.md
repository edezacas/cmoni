# cMoni — sistema visual

Papel casi blanco, tinta casi negra y un único acento naranja. Las cifras mandan: van siempre en monoespaciada y alineadas. La app se diseña para el móvil y se adapta al escritorio.

## Color

Los tokens están en `src/assets/styles.css` (`@theme`) y se usan como clases de Tailwind (`bg-paper`, `text-accent-ink`…).

| Token | Valor | Uso |
|---|---|---|
| `paper` | #FAFAF8 | Fondo de la app y de los paneles |
| `ink` | #111111 | Texto, botón principal, chip activo |
| `muted` | #5F5F5F | Texto secundario y etiquetas |
| `line` | #E2E2DE | Separadores y bordes |
| `wash` | #F1F1ED | Bloques de fondo: cabeceras de día, «Fijos que vienen» |
| `field` | #EDEDE9 | Fondo de los campos y del selector de tipo |
| `track` | #ECECE8 | Pista de las barras |
| `accent` | #FF4F00 | **Solo relleno**: botón ＋, barras de categoría, subrayado del importe |
| `accent-ink` | #C23A00 | Texto en naranja (enlaces, fechas de fijos), botón de eliminar |
| `accent-deep` / `accent-wash` | #922B00 / #FFEDE4 | Chip de concepto elegido |
| `income` | #1E7A43 | Ingresos, «Copiado» |
| `aside` | #2E5AA8 | Ahorro e inversión («Apartado») |
| `warn-wash` / `warn-ink` | #FFF4D6 / #6B4800 | Avisos de la copia |

En modo oscuro los mismos tokens cambian de valor. El tema se elige en Más (Automático, Claro u Oscuro; Automático sigue el sistema) y se aplica con `data-theme` en `<html>`: papel #121211, tinta #F1F1ED, `accent-ink` se aclara a #FF8A57 para seguir pasando AA, e ingresos y apartado a #5CC98A y #8EADEB. Hay tokens propios para lo que en claro era blanco o fijo: `surface` (campos y botones secundarios), `hover`, `faint` (asa y textos de ejemplo), `on-ink` (texto sobre tinta), `accent-strong` (rellenos naranjas con texto blanco) y `toast`. Los colores salen siempre de los tokens. Solo llevan blanco fijo los textos sobre rellenos que son oscuros en los dos modos: el ＋, «Añadir», «Borrar» al deslizar, las iniciales de los bancos y los avisos. La gráfica lee los tokens al dibujarse y se redibuja al cambiar el modo.

Reglas:
- El naranja `accent` no lleva texto encima, salvo el ＋ (un icono grueso, a unos 3,3:1). Un botón con texto va en `ink`, o en `accent-strong` si es el «Añadir» del escritorio o la confirmación de eliminar; `.btn-danger` lleva el texto en `accent-ink`.
- Los gastos van en tinta, no en rojo: son lo normal. El rojo-naranja se reserva para acciones y para un saldo negativo.
- Los colores de los bancos los elige el usuario y solo aparecen como un punto o como el círculo con sus iniciales.

## Tipografía

Atkinson Hyperlegible Next (texto) y Atkinson Hyperlegible Mono (cifras), servidas desde el propio paquete (`@fontsource-variable`) porque la app no hace llamadas remotas y funciona sin conexión.

- Cifra protagonista del Resumen: mono 60px, peso 500, tracking −0,05em; los decimales y el € a 34px en `muted`.
- Importe del formulario: mono 52px.
- Título de página `.page-title` 26px bold; título de sección `.section-title` 18px bold.
- Texto de fila 16px; secundario 13px en `muted`; etiquetas `.label` 13px.
- Toda cifra lleva `.num` (mono, tabular, −0,02em). Importes sin €, con dos decimales y separador de miles (`fmt.amount`); el € solo en la cifra grande.

## Estructura

- **Móvil**: barra inferior de 5 huecos (Resumen, Movimientos, ＋, Fijos, Más). El ＋ es un círculo naranja de 60px que sobresale de la barra. El contenido deja sitio a la barra y a la zona segura (`env(safe-area-inset-*)`).
- **Escritorio (≥768px)**: barra lateral de 240px con «Añadir», la navegación, el estado de la copia y la versión.
- **Panel**: todo diálogo (`AppModal`) es un panel que sube desde abajo en el móvil, con asa, esquinas de 20px y el título a 22px; en el escritorio es un diálogo centrado de 560px. Se cierra con Escape y con la X. El formulario de un movimiento no se cierra al tocar fuera.
- **Listas**: filas de al menos 60px separadas por `line`, sin tarjetas. Los días o grupos llevan una cabecera en `wash` con su total en mono a la derecha.
- **Filas de formulario**: etiqueta en `muted` a la izquierda y valor a la derecha, con selectores nativos para que el móvil abra su propia rueda.

## Componentes

- `.btn` (44px) con las variantes `-primary` (tinta), `-secondary` (`surface` con borde), `-danger`, `-ghost` y `-icon`; el botón principal de un panel mide 56px.
- `.chip` (40px, redondo): un filtro activo se pinta en tinta, con `aria-pressed`.
- El selector de tipo es un grupo de cuatro botones sobre `field`, con el elegido en tinta.
- Los avisos (toast): uno cada vez, oscuros en los dos modos, con un icono y un botón para cerrarlos, encima de la barra inferior. Pueden llevar una acción, como «Deshacer». Los errores van en `accent-strong`, duran 6 s y llevan `role="alert"`.
- Iconos: `AppIcon`, SVG de trazo 1,8 en una cuadrícula de 24. Nunca emoji.

## Movimiento

Un solo momento con intención: el panel sube con `cubic-bezier(.16,1,.3,1)` en 280ms y el fondo se oscurece en 200ms. Los avisos aparecen desde abajo. Todo se desactiva con `prefers-reduced-motion`.

## Interacción

- En Movimientos, tocar una fila la edita. Deslizarla a la izquierda muestra «Editar» y «Borrar».
- Antes de cambiar o borrar un fijo se pregunta a qué ocurrencias afecta.
- Borrar un movimiento no pide confirmación: se borra y aparece «Deshacer» durante 6 s, que lo devuelve tal como estaba. Borrar un banco, una categoría o restaurar una copia sí se confirma, en el diálogo de la app y nunca con `confirm()` (`useConfirm`).
- Los errores del formulario solo aparecen al intentar guardar. Si aparecieran antes, el panel crecería hacia arriba y movería lo que se iba a tocar.
