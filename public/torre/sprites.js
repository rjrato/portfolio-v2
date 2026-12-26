// Sprites em pixel art, desenhados em texto. Cada carácter é um píxel:
//   .  transparente     #  escuro (contorno, cabelo)
//   o  tom escuro       +  tom médio            =  tom claro
// As personagens não têm rosto. São figuras simples e originais.

import * as THREE from 'three';
import { uniformsEra } from './material.js';
import { FAMILIA as LUGAR, MEDIDAS } from './medidas.js';

const CORES = {
  '#': [29, 22, 48],
  o: [122, 59, 70],
  '+': [221, 138, 62],
  '=': [255, 231, 163],
};

// Criança de costas: parada e dois passos.
const TRONCO = [
  '....####....',
  '...######...',
  '..########..',
  '..########..',
  '..########..',
  '...######...',
  '....++++....',
  '..########..',
  '.#oooooooo#.',
  '.#oooooooo#.',
  '.#o=oooo=o#.',
  '.#oooooooo#.',
  '.#oooooooo#.',
  '.+#oooooo#+.',
];
const CRIANCA = [
  [...TRONCO,
    '..########..',
    '..#==##==#..',
    '..#==##==#..',
    '..#++##++#..',
    '..#++##++#..',
    '..###..###..'],
  [...TRONCO,
    '..########..',
    '..#==##==#..',
    '..#==##==#..',
    '..####++#...',
    '......++#...',
    '......###...'],
  [...TRONCO,
    '..########..',
    '..#==##==#..',
    '..#==##==#..',
    '...#++####..',
    '...#++......',
    '...###......'],
];

// Mãe, irmã bebé sentada no chão e pai.
const FAMILIA = [[
  '.....................####...',
  '...####.............######..',
  '..######............######..',
  '.########...........#++++#..',
  '.##++++##...........#++++#..',
  '.##++++##............++++...',
  '.##++++##..........########.',
  '.###++###.........#oooooooo#',
  '..#====#..........#oooooooo#',
  '.#======#.........#oooooooo#',
  '#========#........#o#oooo#o#',
  '#=#====#=#........#o#oooo#o#',
  '#=#====#=#........#o#oooo#o#',
  '#=#====#=#........#o#oooo#o#',
  '#+#====#+#..####..#+#oooo#+#',
  '#+#====#+#.######.+##oooo##+',
  '..#oooo#...#++++#...######..',
  '.#oooooo#..#++++#...######..',
  '.#oooooo#...#++#....##..##..',
  '#oooooooo#.#====#...##..##..',
  '#oooooooo##+====+#..##..##..',
  '#oooooooo#.#====#...##..##..',
  '..#+##+#..#======#..##..##..',
  '..#+##+#..#==##==#..##..##..',
  '..##..##...##..##..###..###.',
]];

// Os fotogramas ficam lado a lado numa só textura.
function criarTextura(fotogramas) {
  const altura = fotogramas[0].length;
  const largura = fotogramas[0][0].length;
  const total = largura * fotogramas.length;
  const dados = new Uint8Array(total * altura * 4);
  fotogramas.forEach((linhas, f) => {
    if (linhas.length !== altura || linhas.some((l) => l.length !== largura)) {
      throw new Error('Todos os fotogramas de um sprite têm de ter o mesmo tamanho.');
    }
    linhas.forEach((linha, y) => {
      [...linha].forEach((c, x) => {
        if (!CORES[c]) return;
        // Nas texturas do WebGL, a primeira linha é a de baixo.
        const i = ((altura - 1 - y) * total + f * largura + x) * 4;
        dados.set([...CORES[c], 255], i);
      });
    });
  });
  const textura = new THREE.DataTexture(dados, total, altura, THREE.RGBAFormat);
  textura.minFilter = THREE.NearestFilter;
  textura.magFilter = THREE.NearestFilter;
  textura.needsUpdate = true;
  return { textura, proporcao: largura / altura };
}

// Um sprite é um retângulo que roda à volta do eixo vertical para ficar sempre
// virado para a câmara. As cores não dependem da luz. Como é desenhado na
// imagem HDR, também passa pela paleta e pelo dithering.
function criarSprite(fotogramas) {
  const { textura, proporcao } = criarTextura(fotogramas);
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uLinear: uniformsEra.uLinear,
      uTextura: { value: textura },
      uFotograma: { value: 0 },
      uFotogramas: { value: fotogramas.length },
      uPresenca: { value: 1 },
    },
    vertexShader: /* glsl */ `
      uniform float uFotograma;
      uniform float uFotogramas;
      varying vec2 vUv;
      void main() {
        vUv = vec2((uv.x + uFotograma) / uFotogramas, uv.y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTextura;
      uniform float uLinear;
      uniform float uPresenca;
      varying vec2 vUv;
      void main() {
        vec4 c = texture2D(uTextura, vUv);
        if (c.a < 0.5) discard;
        // Desaparece píxel a píxel, num padrão 2x2, e não com transparência.
        ivec2 p = ivec2(gl_FragCoord.xy) & 1;
        float limiar = (float(p.x * 2 + (p.x ^ p.y)) + 0.5) / 4.0;
        if (limiar > uPresenca) discard;
        vec3 linear = mix(c.rgb / 12.92, pow((c.rgb + 0.055) / 1.055, vec3(2.4)), step(0.04045, c.rgb));
        gl_FragColor = vec4(mix(c.rgb, linear, uLinear), 1.0);
      }
    `,
  });
  const geometria = new THREE.PlaneGeometry(proporcao, 1);
  geometria.translate(0, 0.5, 0); // a origem fica nos pés
  return new THREE.Mesh(geometria, material);
}

function virarPara(sprite, camara) {
  sprite.rotation.y = Math.atan2(
    camara.position.x - sprite.position.x,
    camara.position.z - sprite.position.z
  );
}

const PASSADA = 0.32; // metros por passo

export function criarSprites() {
  const grupo = new THREE.Group();
  const crianca = criarSprite(CRIANCA);
  const familia = criarSprite(FAMILIA);
  familia.position.set(LUGAR.x, MEDIDAS.CHAO, LUGAR.z);
  familia.scale.setScalar(1.72);
  grupo.add(crianca, familia);

  // Tudo depende da posição no percurso, incluindo o passo: ao recuar no
  // scroll, a animação também anda para trás.
  const atualizar = (percurso, camara) => {
    const { pes, altura, distancia, recuo, era, abertura } = percurso;
    crianca.material.uniforms.uPresenca.value = Math.min(1, Math.max(0, (recuo - 0.6) / 1.2));
    crianca.visible = abertura && recuo > 0.6; // no final, a câmara também recua
    crianca.position.set(...pes);
    crianca.scale.setScalar(altura);
    const passo = Math.floor(distancia / PASSADA) % 2;
    crianca.material.uniforms.uFotograma.value = distancia < 0.05 ? 0 : 1 + passo;
    virarPara(crianca, camara);

    // A família dissolve-se no início da transição para os 16 bits.
    familia.material.uniforms.uPresenca.value = Math.min(1, Math.max(0, 1 - (era - 1) * 4));
    familia.visible = era < 1.25;
    virarPara(familia, camara);
  };

  return { grupo, atualizar };
}
