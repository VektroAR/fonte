/*
  CARTA DE FONTE
  Es el único archivo que hay que tocar para cambiar platos, precios u horarios.
  Fuente: historias destacadas "Carta" de @fonte.restobar (vistas el 22/12/2026, publicadas unas 19 semanas antes).

  Cada plato:   ["Nombre", precio, "descripción"]
  Con tamaños:  el grupo lleva "columnas" y el precio es una lista, uno por columna.
  casa:         el plato "Fonte" de la sección, que sale destacado al final de la lista.
  aparte: true  el grupo es de adicionales y no cuenta para el "desde" del índice.
*/

const LOCAL = {
  direccion: "Libertad 232, Santa Rosa de Calamuchita",
  mapa: "https://maps.app.goo.gl/bSyvTT6X56YgRjS76",
  instagram: "https://www.instagram.com/fonte.restobar",
  zona: "America/Argentina/Cordoba"
};

/* Saludo de la portada según la hora. "desde" y "hasta" en horas. */
const SALUDOS = [
  { desde: 3, hasta: 8, titulo: "Volvemos a las 8.", texto: "Mientras tanto, acá tenés la carta completa.", enlace: "Ver la carta", va: "desayunos" },
  { desde: 8, hasta: 12, titulo: "Buen día.", texto: "Desayunos hasta las 12: café en cuatro tamaños, medialunas y pan casero.", enlace: "Ver desayunos", va: "desayunos" },
  { desde: 12, hasta: 16, titulo: "¿Almorzamos?", texto: "Milanesas, lomos, hamburguesas, pastas caseras y pizzas.", enlace: "Ver milanesas", va: "milanesas" },
  { desde: 16, hasta: 20, titulo: "Buenas tardes.", texto: "Meriendas hasta las 20: café, medialunas, frappés y licuados.", enlace: "Ver meriendas", va: "desayunos" },
  { desde: 20, hasta: 27, titulo: "Buenas noches.", texto: "Picadas para compartir, pizzas y papas. Hasta las 3.", enlace: "Ver picadas", va: "picadas" }
];

/* Fotos de Unsplash (licencia gratuita, uso comercial). Son ilustrativas: no son platos de Fonte.
   Cada clave es un archivo en img (secciones) y en img/chica (portada e índice). El texto lo leen los lectores de pantalla. */
const FOTOS = {
  desayuno: "Tostada con palta y café con leche",
  cafeteria: "Café con leche rodeado de facturas",
  frescos: "Limonada con hielo, limón y menta",
  focaccia: "Focaccias apiladas con jamón, rúcula y queso",
  papas: "Papas fritas con cheddar, panceta y verdeo",
  picada: "Picada de quesos, fiambres y miel",
  milanesa: "Milanesa con papas fritas y limón",
  lomo: "Sándwich de carne y queso con papas fritas",
  hamburguesa: "Hamburguesa doble con cheddar y papas fritas",
  pastas: "Pasta rellena con tomates cherry y parmesano",
  pizza: "Porción de pizza con muzzarella estirándose",
  pizza2: "Pizza entera con albahaca",
  postres: "Tiramisú con café"
};

const CARTA = [
  {
    id: "desayunos", nombre: "Desayunos", lineas: ["Desayunos", "y meriendas"], foto: "desayuno",
    nota: "De 8 a 12 y de 16 a 20 hs.",
    grupos: [{ platos: [
      ["Clásico", 7500, "cafetería tamaño doble o infusión, dos criollos o dos medialunas"],
      ["Infantil", 8000, "leche chocolatada o jugo Baggio con cookies (consultá variedad)"],
      ["Campestre", 12500, "cafetería tamaño doble o infusión, tres tostadas de pan casero, cazuelas de mermeladas o dulce de leche, queso crema o manteca y exprimido de naranja natural"],
      ["Americano", 15500, "cafetería tamaño doble o infusión, tostadas de pan casero, huevos revueltos, panceta ahumada, cazuela de queso crema y exprimido de naranja natural"],
      ["Proteico", 15500, "cafetería tamaño doble o infusión, tostada de pan integral, queso crema, huevos revueltos, palta y exprimido de naranja natural"],
      ["Liviano", 13000, "exprimido de naranja o limonada, yogurt natural, granola o mix de frutos secos y mix de frutas naturales"],
      ["Serrano", 14500, "cafetería tamaño doble o infusión, tostadas de pan casero, jamón cocido y queso tybo, queso crema, huevos revueltos y exprimido de naranja natural"]
    ] }],
    casa: ["Desayuno", 17500, "cafetería tamaño XL, frappé o licuado a elección, exprimido de naranja natural, brusqueta, huevos revueltos, palta y queso crema, yogurt natural con granola o frutos secos"]
  },
  {
    id: "cafeteria", nombre: "Cafetería", lineas: ["Cafetería"], foto: "cafeteria",
    nota: "El café viene en cuatro tamaños.",
    grupos: [
      { columnas: ["Chico", "Jarra", "Doble", "XL"], tazas: true, platos: [
        ["Espresso", [2500, 3500, 4500, 5500]],
        ["Cortado", [2500, 3500, 4500, 5500]],
        ["Café con leche", [2500, 3500, 4500, 5500]]
      ] },
      { platos: [
        ["Infusión", 2500, "té o mate cocido"],
        ["Cappuccino", 5000],
        ["Submarino", 5000],
        ["Café irlandés", 8000],
        ["Latte Nutella", 8000],
        ["Latte caramel", 8000],
        ["Latte mocca", 8000]
      ] },
      { titulo: "Para acompañar", platos: [
        ["Criollo", 2000],
        ["Medialuna", 2000],
        ["Mafalda", 3500],
        ["Alfajor", 3500],
        ["Avocado toast", 8500],
        ["Tostado de jamón y queso", 8500],
        ["Baguette de jamón y queso", 9500]
      ] }
    ]
  },
  {
    id: "frescos", nombre: "Frescos", lineas: ["Frescos"], foto: "frescos",
    nota: "Frappés, licuados, exprimidos y limonadas de jarra.",
    grupos: [
      { titulo: "Frappés", platos: [
        ["Frutilla", 8500],
        ["Dulce de leche", 8500],
        ["Oreo", 8500]
      ] },
      { titulo: "Batidos y refrescos", platos: [
        ["Licuado", 7500, "banana, frutilla, durazno o ananá"],
        ["Licuado multifruta", 8500],
        ["Exprimido de naranja", 7000, "natural"],
        ["Vaso de limonada", 7000],
        ["Limonada tradicional", 14000, "jarra"],
        ["Limonada menta y jengibre", 14000, "jarra"],
        ["Limonada de frutos rojos", 16000, "jarra"]
      ] }
    ]
  },
  {
    id: "focaccias", nombre: "Focaccias", lineas: ["Focaccias"], foto: "focaccia",
    nota: "Todas llevan aderezo a elección.",
    grupos: [{ platos: [
      ["Rúcula", 15000, "jamón crudo, rúcula, queso y tomates asados"],
      ["Agridulce", 15000, "cebolla caramelizada, panceta ahumada y muzzarella"],
      ["Caprese", 13500, "tomates en rodajas finas, muzzarella fresca y hojas de albahaca"],
      ["Primavera", 13500, "jamón cocido, queso tybo, tomates y lechuga"],
      ["Palta", 15500, "palta, tomates secos y huevos duros"],
      ["Queso azul", 15500, "queso azul, nueces picadas y tomates secos"]
    ] }],
    casa: ["Focaccia", 17500, "tomates asados, jamón crudo, muzzarella y queso azul"]
  },
  {
    id: "papas", nombre: "Papas", lineas: ["Papas"], foto: "papas",
    nota: "Para picar solo o para que te las roben.",
    grupos: [{ platos: [
      ["Clásicas", 9500, "papas fritas y mayonesa casera"],
      ["Verdes", 13500, "papas fritas y salsa de verdeo"],
      ["Cheddar", 14500, "papas fritas, queso cheddar y panceta ahumada"],
      ["Molleja", 19500, "papas fritas, mollejas salteadas, muzzarella y mayonesa casera"],
      ["Nuggets o bastoncitos", 9500, "nuggets o bastoncitos de muzzarella, con fritas clásicas"]
    ] }],
    casa: ["Papas", 14500, "papas fritas, huevos revueltos y panceta ahumada"]
  },
  {
    id: "picadas", nombre: "Picadas", lineas: ["Picadas"], foto: "picada",
    nota: "Para dos o para cuatro.",
    grupos: [{ columnas: ["2 pers.", "4 pers."], platos: [
      ["Fiambres", [29000, 49000], "queso tybo, queso azul, jamón cocido, jamón crudo, mortadela, aceitunas negras, aceitunas verdes, escabeche de berenjena, salame, pan de campo, grisines y dips"],
      ["Rebozados", [34500, 56500], "rabas, bastones de muzzarella, aros de cebolla, nuggets de pollo, milanesa de ternera, papas fritas, papas con huevos revueltos y aderezos"]
    ] }],
    casa: ["Picada", [36500, 62000], "variedad de brusquetas, bastones de muzzarella rebozados, queso azul, jamón crudo, panceta ahumada, escabeche de ciervo, papas con cheddar, milanesa de ternera y aderezos"]
  },
  {
    id: "milanesas", nombre: "Milanesas", lineas: ["Milanesas"], foto: "milanesa",
    nota: "De ternera o suprema. Salen con papas fritas, puré o ensalada.",
    grupos: [{ platos: [
      ["Simple", 19000, "milanesa de ternera o suprema"],
      ["Napolitana", 21000, "salsa casera de tomate, jamón, muzzarella y rodajas de tomate"],
      ["Cheddar", 22500, "salsa cheddar y panceta ahumada"],
      ["Azul", 24500, "salsa de queso azul y nueces en trozos"],
      ["Serrana", 24500, "muzzarella, rúcula, jamón crudo y parmesano"]
    ] }],
    casa: ["Milanesa", 26500, "cebolla caramelizada, barbacoa, panceta, huevo frito y perejil"]
  },
  {
    id: "lomos", nombre: "Lomos", lineas: ["Lomos"], foto: "lomo",
    nota: "Todos salen con papas fritas.",
    grupos: [{ platos: [
      ["Simple", 18500, "bife de lomo, lechuga, tomate y mayonesa casera"],
      ["Completo", 21500, "bife de lomo, lechuga, tomate, huevo a la plancha, jamón, muzzarella y mayonesa casera"],
      ["Rúcula", 22500, "bife de lomo, huevo a la plancha, queso parmesano, jamón crudo y aceite de oliva"],
      ["Cheddar", 23500, "bife de lomo, panceta ahumada, huevo a la plancha y aros de cebolla"],
      ["Molleja", 25500, "mollejas salteadas al limón, pimientos asados, lechuga, tomate y mayonesa casera"]
    ] }],
    casa: ["Lomo", 27500, "doble bife de lomo, lechuga, tomate, huevo a la plancha, muzzarella, pimientos asados, panceta ahumada y mayonesa casera"]
  },
  {
    id: "hamburguesas", nombre: "Hamburguesas", lineas: ["Hambur", "guesas"], foto: "hamburguesa",
    nota: "Medallones caseros. Salen con papas fritas.",
    grupos: [{ platos: [
      ["Cheeseburger", 15500, "medallón de hamburguesa casera, queso cheddar y ketchup"],
      ["Bacon cheese", 17000, "medallón de hamburguesa casera, cheddar y panceta ahumada"],
      ["Mexicana", 17500, "doble medallón de hamburguesa casera, guacamole y salsa barbacoa"],
      ["Azul", 18500, "doble medallón de hamburguesa casera, queso azul, rúcula, cebolla caramelizada y alioli"]
    ] }, { titulo: "Para sumar", aparte: true, platos: [
      ["Medallón adicional", 3500]
    ] }],
    casa: ["Hamburguesa", 19500, "doble medallón de hamburguesa casera, cheddar, cebolla caramelizada, panceta ahumada, pepinillos y salsa barbacoa"]
  },
  {
    id: "pastas", nombre: "Pastas", lineas: ["Pastas"], foto: "pastas",
    nota: "Caseras. Incluyen salsa filetto, crema o mixta.",
    grupos: [{ platos: [
      ["Tallarines", 16000, "con salsa a elección"],
      ["Sorrentinos de jamón y queso", 19000, "con salsa a elección"],
      ["Sorrentinos de cuatro quesos", 19000, "con salsa a elección"],
      ["Sorrentinos de carne braseada", 22000, "con salsa a elección"],
      ["Canelones", 22000, "de carne o verdura (consultá variedad), con salsa a elección"]
    ] }, { titulo: "Para sumar", aparte: true, platos: [
      ["Salsa boloñesa", 4000]
    ] }]
  },
  {
    id: "pizzas", nombre: "Pizzas", lineas: ["Pizzas"], foto: "pizza",
    nota: "Con bordes rellenos de queso, si querés.",
    grupos: [
      { titulo: "Clásicas", platos: [
        ["Muzzarella", 21500, "muzzarella, salsa de tomate fresco, orégano y aceitunas"],
        ["Especial", 24000, "jamón cocido, muzzarella, salsa de tomate fresco, orégano, aceitunas y morrones"],
        ["Napolitana", 24000, "tomate, muzzarella, salsa de tomate fresco, orégano, aceitunas y ajo (opcional)"],
        ["Fugazzeta", 24000, "cebolla salteada, muzzarella, salsa de tomate fresco, orégano y aceitunas"],
        ["Jamón y huevo", 24500, "jamón cocido, huevo duro, muzzarella, salsa de tomate fresco, orégano y aceitunas"],
        ["Vegetariana", 24500, "variedad de pimientos, cebolla, champiñones, muzzarella, salsa de tomate fresco, orégano y aceitunas negras"],
        ["Ananá", 29000, "ananá, cerezas, azúcar negra, muzzarella y salsa de tomate fresco"],
        ["Cuatro quesos", 29000, "parmesano, muzzarella, queso azul, provolone, salsa de tomate fresco, orégano y aceitunas"]
      ] },
      { titulo: "De la casa", foto: "pizza2", platos: [
        ["Anchoa", 32000, "anchoa, muzzarella, salsa de tomate fresco, orégano y aceitunas"],
        ["Roque", 29500, "queso azul, muzzarella, salsa de tomate fresco, orégano y aceitunas"],
        ["Palmitos", 32000, "palmitos, salsa golf, muzzarella, salsa de tomate fresco, orégano y aceitunas"],
        ["Rúcula", 32000, "rúcula, jamón crudo, tomates asados, muzzarella, parmesano, aceitunas negras y olivas"],
        ["Argentina", 32000, "papas fritas, huevos fritos, muzzarella, salsa de tomate fresco, orégano y aceitunas"],
        ["Agridulce", 32000, "cebolla caramelizada, champiñones, panceta, orégano y aceitunas"],
        ["Serrana", 34000, "hongos de pino, queso azul, muzzarella, salsa de tomate fresco, orégano y aceitunas"],
        ["Fontanesca", 34500, "salchicha alemana, cantimpalo, salsa barbacoa, muzzarella, salsa de tomate fresco, orégano y aceitunas negras"]
      ] }
    ],
    casa: ["Pizza", 36000, "queso azul, nueces, muzzarella, jamón crudo, tomate, aceitunas negras y aceite de oliva"]
  },
  {
    id: "postres", nombre: "Postres", lineas: ["Postres"], foto: "postres",
    nota: "Preguntá por otras variedades.",
    grupos: [{ platos: [
      ["Tiramisú", 8000, "queso mascarpone, vainillas, azúcar, café espresso, cacao amargo en polvo y un toque de licor"],
      ["Lemon pie", 9000, "masa sablée, limones (jugo y ralladura), azúcar y merengue"],
      ["Chocotorta", 8000, "galletitas Chocolinas, dulce de leche repostero, queso crema, leche y cacao"],
      ["Marquise", 9500, "base de brownie, dulce de leche repostero, crema de leche batida y merengue italiano"]
    ] }]
  }
];
