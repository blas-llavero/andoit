// Proyectos de ejemplo, solo para probar la app sin configurar ninguna IA.
const c = (name, role, quantity, shop_query, model_query, shape, width_mm, height_mm, depth_mm, unit_price) =>
  ({ name, role, quantity, shop_query, model_query, shape, width_mm, height_mm, depth_mm, unit_price });
const PROJECTS = [
  { match: /dron|cuadric|quad|drone/i, hero: 'demo_drone', title: 'Dron cuadricóptero de 5"', summary: 'Cuatro motores sobre un chasis de carbono, gobernados por una controladora y alimentados por una LiPo 4S.', components: [
    c('Chasis de carbono 5"', 'Sujeta todos los componentes y absorbe golpes.', 1, 'chasis dron 5 pulgadas carbono', 'drone frame', 'drone_frame', 220, 30, 220, 32),
    c('Motor sin escobillas 2207', 'Mueve cada hélice.', 4, 'motor brushless 2207 1750kv', 'motor', 'motor', 28, 32, 28, 17),
    c('Hélice tripala 5"', 'Genera el empuje; lleva repuestos.', 8, 'helices 5 pulgadas tripala dron', 'propeller', 'propeller', 127, 8, 127, 1),
    c('Controladora de vuelo F7', 'Estabiliza el dron leyendo el giroscopio.', 1, 'controladora vuelo F7 dron', 'circuit board', 'board', 36, 8, 36, 48),
    c('Variador ESC 4 en 1', 'Regula la potencia de los cuatro motores.', 1, 'ESC 4 en 1 45A', 'circuit board', 'board', 42, 7, 42, 45),
    c('Batería LiPo 4S 1500 mAh', 'Alimenta todo durante unos 5 minutos.', 1, 'bateria lipo 4S 1500mah XT60', 'battery', 'battery', 74, 36, 35, 27),
    c('Cámara FPV', 'Envía la imagen en directo.', 1, 'camara FPV dron 19mm', 'camera', 'camera', 19, 19, 20, 29),
    c('Receptor ELRS', 'Recibe las órdenes de la emisora.', 1, 'receptor ELRS 2.4GHz', 'antenna', 'antenna', 18, 40, 11, 14),
    c('Juego de tornillos M3', 'Une chasis, motores y electrónica.', 1, 'tornillos M3 nylon separadores kit', 'screw', 'screw', 6, 12, 6, 8)] },
  { match: /rieg|plant|huert|jard/i, hero: 'demo_garden', title: 'Riego automático', summary: 'Un ESP32 lee la humedad de la tierra y enciende la bomba cuando está seca.', components: [
    c('Placa ESP32', 'Decide cuándo regar y se conecta al wifi.', 1, 'ESP32 devkit wifi', 'circuit board', 'board', 52, 12, 28, 9),
    c('Sensor de humedad capacitivo', 'Mide el agua que tiene la tierra.', 2, 'sensor humedad suelo capacitivo', 'sensor', 'sensor', 23, 98, 4, 3),
    c('Minibomba de agua 5 V', 'Empuja el agua hasta la maceta.', 1, 'mini bomba agua sumergible 5V', 'water pump', 'pump', 45, 30, 24, 4),
    c('Módulo relé', 'Permite que el ESP32 encienda la bomba.', 1, 'modulo rele 5V 1 canal', 'circuit board', 'board', 50, 18, 26, 3),
    c('Tubo de silicona 1 m', 'Lleva el agua del depósito a la planta.', 1, 'tubo silicona 6mm 1m', 'pipe', 'tube', 9, 9, 300, 4),
    c('Depósito de 5 litros', 'Guarda el agua.', 1, 'deposito agua 5 litros', 'water tank', 'water_drum', 180, 250, 180, 10),
    c('Fuente USB 5 V 2 A', 'Alimenta la placa y la bomba.', 1, 'cargador USB 5V 2A', 'charger', 'device_box', 45, 75, 28, 8),
    c('Cables Dupont', 'Conectan el sensor, el relé y la placa.', 1, 'cables dupont kit', 'cable', 'cable', 120, 12, 120, 5)] },
  { match: /robot|coche|rover|arduino/i, hero: 'demo_robot', title: 'Robot móvil que evita obstáculos', summary: 'Un Arduino mide distancias con ultrasonidos y dirige dos motores.', components: [
    c('Arduino Uno', 'Es el cerebro del robot.', 1, 'arduino uno r3', 'arduino', 'board', 69, 15, 53, 24),
    c('Motor con reductora', 'Mueve cada rueda.', 2, 'motor TT reductora 6V', 'motor', 'motor', 23, 70, 23, 3),
    c('Rueda de goma 65 mm', 'Transmite el movimiento al suelo.', 2, 'rueda robot 65mm motor TT', 'wheel', 'wheel', 65, 65, 27, 2),
    c('Controlador L298N', 'Da potencia a los motores.', 1, 'L298N driver motor', 'circuit board', 'board', 43, 27, 43, 5),
    c('Sensor ultrasónico HC-SR04', 'Mide la distancia a los obstáculos.', 1, 'HC-SR04 sensor ultrasonidos', 'sensor', 'sensor', 45, 20, 15, 3),
    c('Servo SG90', 'Gira el sensor para mirar a los lados.', 1, 'servo SG90', 'servo', 'servo', 23, 29, 12, 3),
    c('Pila 18650', 'Alimenta motores y placa.', 2, 'bateria 18650 protegida', 'battery', 'cell', 18, 65, 18, 6),
    c('Chasis acrílico', 'Es la base donde se atornilla todo.', 1, 'chasis robot acrilico 2WD', 'plate', 'metal_plate', 210, 3, 140, 9),
    c('Tornillería M3', 'Fija las piezas al chasis.', 1, 'kit tornillos M3', 'screw', 'screw', 6, 14, 6, 6)] },
  { match: /l[aá]mpara|luz|lamp|ilumin/i, hero: 'demo_lamp', title: 'Lámpara de escritorio regulable', summary: 'Base y brazo de madera, bombilla LED y regulador en el cable.', components: [
    c('Bombilla LED E27', 'Da la luz.', 1, 'bombilla LED E27 regulable calida', 'light bulb', 'bulb', 60, 110, 60, 6),
    c('Tabla de madera de pino', 'Sirve para la base y el brazo.', 1, 'tabla pino 60x20x2 cm', 'wood plank', 'wood', 600, 20, 200, 9),
    c('Portalámparas E27 con cable', 'Sujeta y conecta la bombilla.', 1, 'portalamparas E27 cable enchufe', 'cable', 'cable', 150, 20, 150, 9),
    c('Regulador de intensidad', 'Ajusta el brillo.', 1, 'regulador intensidad cable LED', 'switch', 'button', 80, 25, 35, 11),
    c('Tornillos para madera', 'Unen el brazo a la base.', 1, 'tornillos madera 4x40', 'screw', 'screw', 8, 40, 8, 4)] }
];
export function demoProject(text) {
  const p = PROJECTS.find((x) => x.match.test(text));
  if (!p) throw new Error('Sin IA configurada solo hay ejemplos. Pulsa «Configurar IA».');
  return p;
}
