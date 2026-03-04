## Características

- **Gestión de Inventario**: Crea y administra items en tu despensa
- **Toma de Inventario Modal**: Interface intuitiva que te permite registrar rápidamente si tienes cada item y su cantidad disponible
- **Diseño Responsive (Mobile First)**: Interfaz optimizada primero para móviles y adaptada a tablets y escritorio
- **Exportar/Importar**: Descarga tu inventario como archivo `.txt` e importa datos en cualquier momento
- **Compartir Datos**: Comparte archivos de inventario con otros usuarios para mantener sincronizado el stock de tu hogar

## Tecnología

Aplicación 100% frontend desarrollada con:
- **HTML** - Estructura
- **Pico.css + CSS propio** - UI liviana, responsive y mobile first (alternativa a Bootstrap)
- **JavaScript** - Lógica de la aplicación

## Instalación

1. Clona el repositorio
2. Abre `index.html` en tu navegador
3. ¡Comienza a gestionar tu despensa!

## Uso

### Crear Items
Agrega nuevos items a tu despensa usando el formulario principal, eligiendo categoría desde un selector y definiendo cantidad en unidades.

### Crear Categorías
Agrega categorías una sola vez y luego selecciónalas desde el listado para evitar escribirlas repetidamente.

### Toma de Inventario
Haz clic en "Iniciar Toma" para abrir el modal de inventario. Para cada item, marca **Sí/No** y registra unidades disponibles. Si marcas **No**, el item queda con stock `0`.

### Exportar Inventario
Descarga tu lista completa de inventario en formato `.txt` para compartir o respaldar.

### Importar Inventario
Importa un archivo `.txt` previamente exportado para cargar datos en tu sistema o actualizar el estado del inventario.
La importación realiza **merge** con los datos locales (no reemplazo total), para evitar pérdida de categorías o items ya cargados.

### Formato del archivo `.txt`
El archivo se guarda como texto plano con estructura JSON, incluyendo categorías e items:

```json
{
	"app": "compras_to_do",
	"version": 1,
	"exportedAt": "2026-03-04T12:00:00.000Z",
	"categories": ["Almacén", "Limpieza"],
	"items": [
		{ "name": "Arroz", "category": "Almacén", "units": 2 },
		{ "name": "Detergente", "category": "Limpieza", "units": 1 }
	]
}
```

- `categories`: catálogo reutilizable para seleccionar categorías.
- `units`: cantidad por unidades de cada producto (libre interpretación del usuario; normalmente paquetes).
- Cada cambio en categorías/items/toma actualiza internamente el snapshot de datos, y el botón **Exportar .txt** siempre descarga la versión más reciente.

## Notas

- Los datos se almacenan en el navegador (localStorage)
- Diseño pensado para usarse cómodamente desde el celular (mobile first)
- Perfecta para compartir responsabilidades en el hogar
- Ideal para coordinar compras en familia
