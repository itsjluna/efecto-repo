export const EDITORIAL_GALLERIES = [
  {
    id: 'weddings',
    title: { en: 'Weddings', es: 'Bodas', fr: 'Mariages' },
    subtitle: {
      en: 'Reception, bridal portraits & floral details',
      es: 'Recepción, retratos nupciales y detalles florales',
      fr: 'Réception, portraits de la mariée & détails floraux',
    },
    cover: '/editorial/wedding04.jpg',
    photos: [
      { id: 'weddings-01', src: '/editorial/wedding04.jpg', aspect: 'landscape' },
      { id: 'weddings-02', src: '/editorial/wedding01.jpg', aspect: 'portrait' },
      { id: 'weddings-03', src: '/editorial/wedding02.jpg', aspect: 'landscape' },
      { id: 'weddings-04', src: '/editorial/wedding03.jpg', aspect: 'landscape' },
    ],
  },
  {
    id: 'family',
    title: { en: 'Family', es: 'Familia', fr: 'Famille' },
    subtitle: {
      en: 'Outdoor autumn portraits & couple studies',
      es: 'Retratos familiares de otoño y sesión de pareja',
      fr: 'Portraits de famille en automne & séance couple',
    },
    cover: '/editorial/family01.jpg',
    photos: [
      { id: 'family-01', src: '/editorial/family01.jpg', aspect: 'landscape' },
      { id: 'family-02', src: '/editorial/family02.jpg', aspect: 'landscape' },
      { id: 'family-03', src: '/editorial/family03.jpg', aspect: 'landscape' },
    ],
  },
  {
    id: 'events',
    title: { en: 'Events', es: 'Eventos', fr: 'Événements' },
    subtitle: {
      en: 'Corporate gathering, stage moments & seasonal banquet',
      es: 'Encuentro corporativo, escenario y banquete de temporada',
      fr: 'Rassemblement corporatif, scène & banquet de saison',
    },
    cover: '/editorial/event03.jpg',
    photos: [
      { id: 'events-01', src: '/editorial/event03.jpg', aspect: 'landscape' },
      { id: 'events-02', src: '/editorial/event01.jpg', aspect: 'wide' },
      { id: 'events-03', src: '/editorial/event02.jpg', aspect: 'landscape' },
      { id: 'events-04', src: '/editorial/event04.jpg', aspect: 'landscape' },
    ],
  },
  {
    id: 'birthdays',
    title: { en: 'Celebrations', es: 'Celebraciones', fr: 'Célébrations' },
    subtitle: {
      en: 'Private birthday dinner, candid toasts & keepsake details',
      es: 'Cena privada de cumpleaños, brindis y detalles',
      fr: 'Dîner d’anniversaire privé, toasts & détails',
    },
    cover: '/editorial/birthday03.jpg',
    photos: [
      { id: 'birthdays-01', src: '/editorial/birthday03.jpg', aspect: 'landscape' },
      { id: 'birthdays-02', src: '/editorial/birthday01.jpg', aspect: 'landscape' },
      { id: 'birthdays-03', src: '/editorial/birthday02.jpg', aspect: 'landscape' },
      { id: 'birthdays-04', src: '/editorial/birthday04.jpg', aspect: 'landscape' },
    ],
  },
];

export const EDITORIAL_HERO_PLATES = [
  { id: 'hero-1', galleryId: 'weddings', src: '/editorial/wedding04.jpg' },
  { id: 'hero-2', galleryId: 'family', src: '/editorial/family02.jpg' },
  { id: 'hero-3', galleryId: 'events', src: '/editorial/event03.jpg' },
  { id: 'hero-4', galleryId: 'birthdays', src: '/editorial/birthday03.jpg' },
  { id: 'hero-5', galleryId: 'weddings', src: '/editorial/wedding03.jpg' },
];
