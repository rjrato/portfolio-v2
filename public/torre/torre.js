// A torre de vigia, modelada a partir de fotografias do local.
// Convenção: 1 unidade = 1 metro, norte = -Z, este = +X. O centro da torre é (0, 0).

import * as THREE from 'three';
import { criarMaterial, criarMaterialVidro } from './material.js';
import { comArestas, comGrosso } from './geometria.js';
import { CUPULA, DEGRAU, MEDIDAS } from './medidas.js';

const { LADO, FUNDO, PAREDE, CORREDOR, ESCADA, CHAO, ANDAR1, TERRACO } = MEDIDAS;
const LAJE = 0.2;
const GUARDA = 0.95;    // altura dos corrimãos
const ABERTURA_SUL = 1.1; // onde acaba a abertura das lajes, por cima das escadas
// As escadas vão até à guarda do lado este: o corrimão exterior é um só, desde
// o pilar até ao fim do lanço (na fotografia, a guarda do patamar continua nele).
const EXT = LADO - 0.1;  // eixo do corrimão exterior das escadas e da guarda este
const XE = EXT + 0.04;   // lado de fora das escadas
const BORDA_OESTE = CORREDOR + 0.08; // onde a laje deixa de cobrir o vão das escadas

// Porta do quarto do rés do chão, aberta, na parede interior.
const PORTA = { norte: 0.85, sul: 1.95, altura: CHAO + 2 };

export function criarTorre(grupo, grupoVidros, detalhe) {
  const cal = criarMaterial({ cor: '#ebe7de', detalhe, rugosidade: 0.9, contraste: 0.3, relevo: 0.006, escalaUv: [2, 2] });
  const betao = criarMaterial({ cor: '#aaa497', detalhe, rugosidade: 0.95, contraste: 0.5, relevo: 0.004, escalaUv: [2, 1] });
  const ferro = criarMaterial({ cor: '#2b2624', detalhe, rugosidade: 0.6, contraste: 0.2, relevo: 0 });
  const vidro = criarMaterialVidro();
  const madeira = criarMaterial({ cor: '#4b3226', detalhe, rugosidade: 0.7, contraste: 0.3, relevo: 0.004 });

  const juntar = (geometria, material, x, y, z) => {
    const malha = new THREE.Mesh(comGrosso(geometria), material);
    malha.position.set(x, y, z);
    grupo.add(malha);
    return malha;
  };
  // Caixa definida pelos seus limites, e não pelo centro.
  const caixa = (material, x0, x1, y0, y1, z0, z1) =>
    juntar(
      new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0),
      material,
      (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2
    );

  // --- Corpo ---
  caixa(betao, -LADO, LADO, 0, CHAO, -FUNDO, FUNDO);
  // Rés do chão: quatro paredes, porque se vê o quarto pela porta aberta.
  const teto = ANDAR1 - LAJE;
  caixa(cal, -LADO, PAREDE, CHAO, teto, FUNDO - 0.2, FUNDO);
  caixa(cal, -LADO, PAREDE, CHAO, teto, -FUNDO, -FUNDO + 0.2);
  caixa(cal, -LADO, -LADO + 0.2, CHAO, teto, -FUNDO + 0.2, FUNDO - 0.2);
  caixa(cal, PAREDE - 0.15, PAREDE, CHAO, teto, -FUNDO + 0.2, PORTA.norte);
  caixa(cal, PAREDE - 0.15, PAREDE, CHAO, teto, PORTA.sul, FUNDO - 0.2);
  caixa(cal, PAREDE - 0.15, PAREDE, PORTA.altura, teto, PORTA.norte, PORTA.sul);
  // Primeiro andar constituido por um bloco com uma porta fechada.
  caixa(cal, -LADO, PAREDE, teto, TERRACO - LAJE, -FUNDO, FUNDO);
  caixa(madeira, PAREDE, PAREDE + 0.03, ANDAR1, ANDAR1 + 2, PORTA.norte, PORTA.sul);

  // Pilares do lado este e vigas entre eles.
  for (const z of [-FUNDO, FUNDO - 0.4]) {
    caixa(cal, ESCADA, LADO, CHAO, TERRACO - LAJE, z, z + 0.4);
  }
  for (const topo of [ANDAR1, TERRACO - LAJE]) {
    // A viga do lado este sobe até ao piso de cima (o do terraço fica 0,2 m acima da laje).
    caixa(cal, ESCADA + 0.1, LADO, topo - 0.4, topo === ANDAR1 ? topo : TERRACO, -FUNDO + 0.4, FUNDO - 0.4);
    caixa(cal, PAREDE, ESCADA, topo - 0.4, topo, FUNDO - 0.2, FUNDO);
    caixa(cal, PAREDE, ESCADA, topo - 0.4, topo, -FUNDO, -FUNDO + 0.2);
  }

  // O teto do 1.º andar sobre as escadas não é uniforme: à volta da passagem para
  // o 2.º andar fica ao nível da viga do lado este (0,4 m mais baixo que a laje),
  // com um buraco estreito por onde se sobe. Os dois corrimãos acabam à mesma altura.
  const BAIXO = TERRACO - LAJE - 0.4;
  caixa(cal, CORREDOR, BORDA_OESTE, BAIXO, TERRACO - LAJE, DEGRAU.norte, ABERTURA_SUL); // tão larga como a viga inclinada

  // --- Lajes: cada uma tem uma abertura por cima das escadas ---
  const lajeComAbertura = (topo, beiral, oeste) => {
    const y0 = topo - LAJE;
    // A laje do lado do corredor cobre o eixo do corrimão e da viga das escadas
    // (CORREDOR + 0,04): assim ambos acabam no teto, como na fotografia.
    caixa(betao, oeste, BORDA_OESTE, y0, topo, -FUNDO - beiral, FUNDO + beiral);
    caixa(betao, XE, LADO + beiral, y0, topo, -FUNDO - beiral, FUNDO + beiral);
    caixa(betao, BORDA_OESTE, XE, y0, topo, -FUNDO - beiral, DEGRAU.norte);
    caixa(betao, BORDA_OESTE, XE, y0, topo, ABERTURA_SUL, FUNDO + beiral);
  };
  lajeComAbertura(ANDAR1, 0, PAREDE);
  lajeComAbertura(TERRACO, 0.15, -LADO - 0.15);

  // --- Escadas: degraus abertos entre duas vigas inclinadas ---
  const degraus = [];
  const barras = []; // cada barra vertical: [x, y, z, altura]
  // Os corrimãos acabam no teto (o do lado do corredor, na laje) ou na viga (o do
  // lado este). "fimInterior" e "fimExterior" (0 a 1) dizem até onde vai cada um,
  // como fração do lanço: é onde a sua altura chega à face de baixo.
  const inclinadas = (base, topo, fimInterior = 1, fimExterior = 1) => {
    const subida = topo - base;
    const corrida = DEGRAU.sul - DEGRAU.norte;
    const comprimento = Math.hypot(subida, corrida);
    const angulo = Math.atan2(subida, corrida);
    for (const x of [CORREDOR + 0.04, EXT]) {
      const fim = x === EXT ? fimExterior : fimInterior;
      const meioK = fim / 2;
      const meioY = base + subida * meioK;
      const meioZ = DEGRAU.sul - corrida * meioK;
      // A viga do lado este é mais alta: o topo fica 14 cm acima do degrau e acaba
      // ao nível do piso de cima, para não se ver o último degrau nem o fim dela.
      const alta = x === EXT;
      const kViga = alta ? (topo - 0.14 - base) / subida : 1;
      const viga = alta
        ? juntar(new THREE.BoxGeometry(0.08, 0.4, comprimento * kViga), cal, x, base + subida * kViga / 2 - 0.114, DEGRAU.sul - corrida * kViga / 2)
        : juntar(new THREE.BoxGeometry(0.08, 0.24, comprimento), cal, x, base + subida / 2 - 0.14, (DEGRAU.sul + DEGRAU.norte) / 2);
      viga.rotation.x = angulo;
      if (alta) {
        // O resto, até à laje de cima: um bloco ao nível do piso, para a viga
        // não acabar no último degrau mas no patamar.
        const zFim = DEGRAU.sul - corrida * kViga;
        caixa(cal, x - 0.04, x + 0.04, topo - 0.45, topo, DEGRAU.norte, zFim + 0.3);
      }
      const corrimao = juntar(new THREE.BoxGeometry(0.05, 0.05, comprimento * fim), ferro, x, meioY + GUARDA, meioZ);
      corrimao.rotation.x = angulo;
      for (let i = 1; i < DEGRAU.numero; i += 1) {
        const k = i / DEGRAU.numero;
        // Onde o corrimão já acabou no teto, os ferros continuam, mais curtos, até lá.
        const alt = k > fim - 0.02 ? GUARDA - subida * (k - fim) : GUARDA;
        if (alt < 0.1) continue;
        barras.push([x, base + subida * k, DEGRAU.sul - corrida * k, alt]);
      }
    }
    for (let i = 1; i < DEGRAU.numero; i += 1) {
      const k = i / DEGRAU.numero;
      degraus.push([base + subida * k, DEGRAU.sul - corrida * (k - 0.5 / DEGRAU.numero)]);
    }
  };
  const ateAoTeto = (base, topo, folgaDoTeto) => (topo - folgaDoTeto - GUARDA - base) / (topo - base);
  // 1.º lanço: o teto é a laje do 1.º andar (0,2 m) e a viga tem 0,4 m.
  inclinadas(CHAO, ANDAR1, ateAoTeto(CHAO, ANDAR1, LAJE), ateAoTeto(CHAO, ANDAR1, 0.4));
  // 2.º lanço: o teto é a laje do terraço e a viga, a do terraço.
  inclinadas(ANDAR1, TERRACO, ateAoTeto(ANDAR1, TERRACO - LAJE, 0.4), ateAoTeto(ANDAR1, TERRACO - LAJE, 0.4));

  // --- Guardas horizontais ---
  const guarda = (x0, z0, x1, z1, y) => {
    const tamanho = Math.hypot(x1 - x0, z1 - z0);
    const aoLongoDeX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    const geometria = aoLongoDeX
      ? new THREE.BoxGeometry(tamanho, 0.05, 0.05)
      : new THREE.BoxGeometry(0.05, 0.05, tamanho);
    juntar(geometria, ferro, (x0 + x1) / 2, y + GUARDA, (z0 + z1) / 2);
    const n = Math.max(1, Math.round(tamanho / 0.18));
    for (let i = 0; i <= n; i += 1) {
      const k = i / n;
      barras.push([x0 + (x1 - x0) * k, y, z0 + (z1 - z0) * k, GUARDA]);
    }
  };
  guarda(PAREDE, FUNDO - 0.1, ESCADA, FUNDO - 0.1, ANDAR1);
  guarda(PAREDE, -FUNDO + 0.1, ESCADA, -FUNDO + 0.1, ANDAR1);
  // Lado este: a guarda do patamar continua o corrimão exterior do 1.º lanço, e
  // o do 2.º começa no pilar sul, ao nível, antes de subir.
  guarda(EXT, FUNDO - 0.4, EXT, DEGRAU.sul, ANDAR1);
  // Do lado do corredor, o vão tem guarda ao nível desde o cimento de trás do
  // 2.º lanço (onde a viga desce à altura do corrimão) até ao fim do 1.º.
  const CIMENTO = DEGRAU.sul - (DEGRAU.sul - DEGRAU.norte) * ((GUARDA + 0.29) / (TERRACO - ANDAR1));
  guarda(CORREDOR + 0.04, CIMENTO, CORREDOR + 0.04, DEGRAU.norte, ANDAR1); // na linha da viga do 2.º lanço
  // Do lado este, a guarda vai do mesmo ponto até ao pilar norte, em cima da viga.
  guarda(EXT, CIMENTO, EXT, -FUNDO + 0.4, ANDAR1);
  // Por trás do 2.º lanço, o vão entre o piso e a face de baixo da viga também
  // leva ferros, até a viga chegar ao piso.
  for (const [x, folga] of [[CORREDOR + 0.04, 0.29], [EXT, 0.37]]) {
    for (let z = CIMENTO + 0.18; z < DEGRAU.sul; z += 0.18) {
      const alt = ((DEGRAU.sul - z) / (DEGRAU.sul - DEGRAU.norte)) * (TERRACO - ANDAR1) - folga + 0.03;
      if (alt > 0.1) barras.push([x, ANDAR1, z, alt]);
    }
  }
  const [gx, gz] = [LADO, FUNDO];
  guarda(-gx, gz, gx, gz, TERRACO);
  guarda(-gx, -gz, gx, -gz, TERRACO);
  guarda(-gx, -gz, -gx, gz, TERRACO);
  guarda(gx, -gz, gx, gz, TERRACO);
  // Proteção da abertura das escadas no terraço. O lado norte fica livre.
  guarda(CORREDOR, ABERTURA_SUL, ESCADA, ABERTURA_SUL, TERRACO);

  // --- Dois garrafões brancos de 20 litros ---
  // Ficam no 1.º andar, encostados à guarda sul e à parede do lado das portas
  // (a oeste, à direita de quem desce o corredor para sul), lado a lado. A
  // tampa está do lado norte, virada para quem passa; a pega fica atrás.
  const plastico = criarMaterial({ cor: '#e9ece7', detalhe, rugosidade: 0.4, contraste: 0.1, relevo: 0 });
  const tampa = criarMaterial({ cor: '#1b1918', detalhe, rugosidade: 0.5, contraste: 0.1, relevo: 0 });
  const garrafao = (x, z) => {
    const [l, p, corpo, ombro] = [0.27, 0.32, 0.31, 0.07];
    const base = ANDAR1;
    caixa(plastico, x - l / 2, x + l / 2, base, base + corpo, z - p / 2, z + p / 2);
    caixa(plastico, x - l / 2 + 0.02, x + l / 2 - 0.02, base + corpo, base + corpo + ombro, z - p / 2 + 0.02, z + p / 2 - 0.02);
    const topo = base + corpo + ombro;
    // Tampa preta à frente (norte), no eixo da pega.
    juntar(new THREE.CylinderGeometry(0.026, 0.026, 0.02, 12), tampa, x, topo + 0.01, z - 0.105);
    juntar(new THREE.CylinderGeometry(0.034, 0.034, 0.028, 12), tampa, x, topo + 0.034, z - 0.105);
    // Pega ao centro, no sentido sul -> tampa: dois montantes e uma barra ao longo de Z.
    for (const dz of [0.01, 0.115]) caixa(plastico, x - 0.014, x + 0.014, topo, topo + 0.05, z + dz - 0.012, z + dz + 0.012);
    caixa(plastico, x - 0.014, x + 0.014, topo + 0.05, topo + 0.07, z - 0.002, z + 0.127);
  };
  const ZG = FUNDO - 0.1 - 0.02 - 0.16; // costas encostadas à guarda sul
  garrafao(PAREDE + 0.02 + 0.135, ZG);
  garrafao(PAREDE + 0.02 + 0.135 + 0.28, ZG);

  // --- Lata de tinta de 15 litros, sem tampa, no canto nordeste da parede ---
  // Servia de caixote do lixo. Fica dentro da guarda norte, encostada à parede.
  const lata = criarMaterial({ cor: '#b4b3ac', detalhe, rugosidade: 0.5, contraste: 0.25, relevo: 0 });
  {
    const [r, h] = [0.14, 0.34];
    const x = PAREDE + 0.02 + r;
    const z = -FUNDO + 0.1 + 0.02 + r;
    const y = ANDAR1;
    juntar(new THREE.CylinderGeometry(r, r, h, 24, 1, true), lata, x, y + h / 2, z);
    // Parede interior: o mesmo cilindro com a face virada para dentro.
    // (Espelhar com scale -1 não serve: o three.js compensa o enrolamento e a
    // metade de trás continuava invisível. Inverte-se mesmo a ordem dos índices.)
    const interior = new THREE.CylinderGeometry(r - 0.004, r - 0.004, h, 24, 1, true);
    const indice = interior.index;
    for (let i = 0; i < indice.count; i += 3) {
      const b = indice.getX(i + 1);
      indice.setX(i + 1, indice.getX(i + 2));
      indice.setX(i + 2, b);
    }
    const normais = interior.attributes.normal;
    for (let i = 0; i < normais.count; i += 1) {
      normais.setXYZ(i, -normais.getX(i), -normais.getY(i), -normais.getZ(i));
    }
    juntar(interior, ferro, x, y + h / 2, z);
    juntar(new THREE.CylinderGeometry(r - 0.004, r - 0.004, 0.01, 24), ferro, x, y + 0.01, z); // fundo
    // Rebordo à volta da boca e aro de reforço a meio.
    juntar(new THREE.CylinderGeometry(r + 0.008, r + 0.008, 0.02, 24, 1, true), lata, x, y + h - 0.01, z);
    juntar(new THREE.CylinderGeometry(r + 0.004, r + 0.004, 0.015, 24, 1, true), lata, x, y + h / 2, z);
  }

  const instancias = (geometria, material, lista, colocar) => {
    const malha = new THREE.InstancedMesh(comGrosso(geometria), material, lista.length);
    const m = new THREE.Matrix4();
    lista.forEach((item, i) => malha.setMatrixAt(i, colocar(m, item)));
    malha.frustumCulled = false;
    grupo.add(malha);
  };
  instancias(
    new THREE.BoxGeometry(XE - CORREDOR - 0.12, 0.07, 0.28), betao, degraus,
    (m, [y, z]) => m.makeTranslation((CORREDOR + XE) / 2, y - 0.035, z)
  );
  instancias(
    new THREE.BoxGeometry(0.02, 1, 0.02), ferro, barras,
    (m, [x, y, z, alt]) => m.makeScale(1, alt, 1).setPosition(x, y + alt / 2, z)
  );

  // --- Cúpula octogonal ---
  // O cilindro do three.js tem um vértice virado a sul. Uma rotação de 22,5°
  // vira uma face para cada ponto cardeal e colateral.
  const octogono = (apotema, altura) => {
    const raio = apotema / Math.cos(Math.PI / 8);
    const g = comArestas(new THREE.CylinderGeometry(raio, raio, altura, 8));
    return g.rotateY(Math.PI / 8);
  };
  const { APOTEMA, PEITORIL, LINTEL } = CUPULA;
  const peitoril = TERRACO + PEITORIL;
  const lintel = TERRACO + LINTEL;
  juntar(octogono(APOTEMA, 0.15), cal, 0, lintel + 0.075, 0);
  juntar(octogono(APOTEMA + 0.65, 0.28), cal, 0, lintel + 0.29, 0);

  // A cúpula é oca. Cada face é um grupo virado para fora (-Z local), o que
  // permite usar as mesmas posições nas oito faces.
  const largura = 2 * APOTEMA * Math.tan(Math.PI / 8);
  for (let i = 0; i < 8; i += 1) {
    const face = new THREE.Group();
    face.position.set(0, TERRACO, 0);
    face.rotation.y = (-i * Math.PI) / 4; // a face i está virada para o azimute i * 45
    grupo.add(face);
    const parte = (material, l, a, p, x, y, z) => {
      const malha = new THREE.Mesh(comGrosso(new THREE.BoxGeometry(l, a, p)), material);
      malha.position.set(x, y, z);
      face.add(malha);
      return malha;
    };
    const z = -APOTEMA + 0.05;
    // Pilar no canto, partilhado com a face seguinte.
    const canto = new THREE.Group();
    canto.rotation.y = -Math.PI / 8;
    face.add(canto);
    const pilar = new THREE.Mesh(comGrosso(new THREE.BoxGeometry(0.2, LINTEL, 0.12)), cal);
    pilar.position.set(0, LINTEL / 2, -APOTEMA / Math.cos(Math.PI / 8) + 0.07);
    canto.add(pilar);

    if (i === 7) {
      // Noroeste: a porta abre para dentro, para o lado da janela norte.
      // Para quem entra, as dobradiças ficam à esquerda e o manípulo à direita.
      const ABERTURA = 2.25; // radianos: quase encostada à parede norte
      const folha = new THREE.Group();
      folha.position.set(0.46, 0, z + 0.05);
      folha.rotation.y = Math.PI + ABERTURA; // com PI, está fechada
      face.add(folha);
      const aro = (l, a, x, y) => {
        const malha = new THREE.Mesh(comGrosso(new THREE.BoxGeometry(l, a, 0.04)), cal);
        malha.position.set(x, y, 0);
        folha.add(malha);
      };
      aro(0.06, 2, 0.03, 1);
      aro(0.06, 2, 0.83, 1);
      aro(0.86, 0.8, 0.43, 0.4);
      aro(0.86, 0.06, 0.43, 1.97);
      for (const lado of [-0.045, 0.045]) {
        const manipulo = new THREE.Mesh(comGrosso(new THREE.BoxGeometry(0.12, 0.025, 0.03)), ferro);
        manipulo.position.set(0.78, 1.02, lado);
        folha.add(manipulo);
      }
      continue;
    }
    parte(cal, largura, PEITORIL, 0.1, 0, PEITORIL / 2, z);
    // Caixilho: um montante ao meio e uma travessa.
    parte(cal, 0.05, LINTEL - PEITORIL, 0.04, 0, (PEITORIL + LINTEL) / 2, z);
    parte(cal, largura, 0.05, 0.04, 0, LINTEL - 0.35, z);
    const painel = new THREE.Mesh(new THREE.PlaneGeometry(largura - 0.1, LINTEL - PEITORIL), vidro);
    painel.position.set(0, (PEITORIL + LINTEL) / 2, z);
    painel.rotation.y = Math.PI; // a frente do plano fica virada para fora
    const suporte = new THREE.Group();
    suporte.position.copy(face.position);
    suporte.rotation.copy(face.rotation);
    suporte.add(painel);
    grupoVidros.add(suporte);
  }

  // Antenas.
  const antena = (x, z, altura) =>
    juntar(new THREE.CylinderGeometry(0.03, 0.03, altura, 6), ferro, x, lintel + 0.4 + altura / 2, z);
  antena(0.3, 0.2, 1.6);
  antena(-1.1, -0.9, 2.4);
}
