// What changed for the players in each version, only in Spanish. The first one is the current version:
// add the new ones at the beginning.
export const changelog = [
  {
    version: 'v0.0.5',
    date: '2027-01-01',
    title: 'Nuevas imágenes de las unidades especiales',
    changes: ['El Halcón Milenario tiene su propia imagen.']
  },
  {
    version: 'v0.0.4',
    date: '2026-12-31',
    title: 'Las unidades de tus planetas en la sección de flotas',
    changes: [
      'La sección Flotas muestra primero tus planetas con las unidades que hay en cada uno, y puedes enviar una flota desde ellos.'
    ]
  },
  {
    version: 'v0.0.3',
    date: '2026-12-31',
    title: 'Nueva sección de flotas e imágenes de los planetas especiales',
    changes: [
      'La nueva sección Flotas reúne tus flotas en vuelo, tus unidades en otros planetas, las conquistas y las flotas de otros jugadores, incluidos los ataques entrantes.',
      'El sobre de la barra superior muestra tus mensajes sin leer y abre la sección Mensajes.',
      'Nuevas imágenes de las 16 investigaciones de los Fotox.',
      'Las flotas ya no se muestran en Naves. Siguen en Inicio (antes Dashboard), Galaxia y Planetas.',
      'Cada planeta especial tiene su propia imagen. Los mensajes antiguos conservan la anterior.',
      'Cada uno de tus planetas muestra en pequeño la tropa, la nave y la defensa que está construyendo.',
      'Corregido: con una conexión lenta, tus flotas, recursos o construcciones podían volver a mostrar datos antiguos durante unos segundos.'
    ]
  },
  {
    version: 'v0.0.2',
    date: '2026-12-31',
    title: 'Menos mensajes de exploración y cambios en los planetas especiales',
    changes: [
      'La exploración automática solo envía informes de planetas especiales o con dueño. La manual siempre envía un informe.',
      'Se han eliminado los informes de exploración anteriores, incluidos los manuales. Los planetas siguen explorados.',
      'Los planetas especiales producen recursos al 200 %, salvo Arrakis, que pasa del 1000 % al 300 %.',
      'El tiempo base de construcción de cada gusano de arena de Arrakis sube a 30 minutos.',
      'Las unidades desbloqueadas aparecen primero. Las capturadas o traídas de planetas especiales se muestran en la misma lista.',
      'Las colas de investigación y construcción avanzan más rápido cuando se rechazan varias órdenes seguidas.',
      'Tus planetas están siempre a la vista, a la derecha de la pantalla: pulsa uno para seleccionarlo.',
      'Las flotas, incluidos los ataques entrantes, solo se muestran en Dashboard, Naves, Galaxia y Planetas.',
      'La investigación y las construcciones en curso aparecen en una sola fila, y cada sección se abre desde arriba.',
      'En el móvil, el menú lateral se abre y se cierra con un botón.',
      'Nuevas imágenes de las unidades Fotox y de las unidades neutrales.',
      'El estado del servidor muestra la versión del juego en cada uno de los segundos más lentos.',
      'Puedes consultar los cambios de cada versión en Novedades.'
    ]
  },
  {
    version: 'v0.0.1',
    date: '2026-12-30',
    title: 'Lanzamiento de la primera alfa',
    changes: [
      'Apertura de Galactic Commander.',
      'Cinco razas jugables con características propias.',
      'Investigaciones y construcción de unidades.',
      'Exploración manual y automática de la galaxia.',
      'Colonización y conquista de planetas.',
      'Batallas, saqueos y captura de naves.',
      'Planetas especiales y héroes.',
      'Creación y gestión de alianzas.',
      'Clasificación individual.',
      'Simulador de batallas.',
      'Historial de tareas e informes.'
    ]
  }
]

export const currentVersion = changelog[0].version
