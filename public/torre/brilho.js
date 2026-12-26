// O brilho de Grândola: o reflexo do sol num vidro, como num espelho,
// visto a 10,6 km. Aparece no clique e é a porta para a galeria dos projetos.
// Ao levantar os binóculos, fica atrás deles.
//
// Um reflexo destes é muito mais pequeno do que um píxel, mas muito mais
// intenso do que o branco. O que o olho vê é a luz espalhada à volta: um núcleo
// que satura, um halo suave e raios finos (a difração nas pestanas e na lente).
// Por isso, o brilho é desenhado em píxeis da imagem, e não em metros: um
// quadrado virado para a câmara, centrado no ponto do mundo, com a luz somada à
// cena (blending aditivo). O núcleo passa de 1,0 e o tone mapping de pos.js
// trata-o como luz forte.
//
// O ar quente da planície faz o brilho tremer. A cintilação usa o relógio do
// movimento contínuo, com um número inteiro de voltas por ciclo (movimento.js).

import * as THREE from 'three';
import { BRILHO } from './percurso.js';
import { faseEm, ondaEm } from './movimento.js';

const LINHAS_DE_REFERENCIA = 900; // com 900 linhas, 1 unidade do shader = 1 píxel
const RAIOS = 22;                  // comprimento dos raios principais, em unidades

const VERTEX = /* glsl */ `
  uniform vec3 uCentro;
  uniform vec2 uGrelha;   // píxeis da imagem interna
  uniform float uMeiaLado; // metade do lado do quadrado, em píxeis
  varying vec2 vPx;
  void main() {
    vec4 c = projectionMatrix * viewMatrix * vec4(uCentro, 1.0);
    vPx = position.xy * uMeiaLado;
    // O deslocamento é feito no ecrã, por isso o tamanho não muda com a distância.
    c.xy += vPx * 2.0 / uGrelha * c.w;
    // Profundidade fixa entre a dos binóculos (até 0,8, material.js) e a do
    // mundo (acima de 0,88): o modelo dos binóculos tapa o brilho, mas o chão
    // à frente não lhe corta o halo nem os raios.
    c.z = 0.84 * c.w;
    gl_Position = c;
  }
`;

const FRAGMENT = /* glsl */ `
  uniform float uEscala;   // píxeis por unidade
  uniform float uForca;    // 0 antes do clique, 1 depois
  uniform float uCintila;  // à volta de 1
  varying vec2 vPx;

  // Um raio ao longo de x: fino, a afinar até ao comprimento "l".
  float raio(vec2 a, float l) {
    return exp(-a.y / (0.35 + 0.03 * a.x)) * max(0.0, 1.0 - a.x / l);
  }

  void main() {
    vec2 q = vPx / uEscala;
    float r = length(q);
    float nucleo = exp(-r * r * 0.5);
    float halo = exp(-r / 5.0) * 0.18 + exp(-r / 14.0) * 0.04;
    float l = ${RAIOS.toFixed(1)} * uCintila;
    vec2 a = abs(q);
    // Quatro raios principais e quatro diagonais, mais curtos e mais fracos.
    float raios = raio(a, l) + raio(a.yx, l);
    vec2 d = abs(vec2(q.x + q.y, q.x - q.y)) * 0.7071;
    raios += 0.45 * (raio(d, l * 0.55) + raio(d.yx, l * 0.55));
    float luz = nucleo * 12.0 + halo * 3.0 + raios * 0.9;
    gl_FragColor = vec4(vec3(1.0, 0.95, 0.85) * luz * uForca * uCintila, 1.0);
  }
`;

export function criarBrilho(grupo, uGrelha) {
  const uniforms = {
    uCentro: { value: new THREE.Vector3(BRILHO.x, BRILHO.y, BRILHO.z) },
    uGrelha, // partilhado com o material do mundo (main.js)
    uMeiaLado: { value: 1 },
    uEscala: { value: 1 },
    uForca: { value: 0 },
    uCintila: { value: 1 },
  };
  const malha = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    // O halo e os raios nascem no olho e na lente: o chão à frente não os corta
    // (ver a profundidade no vertex shader). Da varanda, nada tapa o centro
    // (teste dos pilares).
  }));
  malha.frustumCulled = false; // a posição só é conhecida no shader
  malha.renderOrder = 100;     // depois de tudo, por cima do que está atrás
  grupo.add(malha);

  // "ampliacao" é a dos binóculos (1 a olho nu). "instante" é o do relógio.
  return (percurso, ampliacao, instante) => {
    // Na névoa do futuro, desaparece com o que está mais longe (material.js).
    const forca = percurso.brilho * Math.max(0, 1 - 2.5 * percurso.futuro);
    malha.visible = forca > 0;
    if (!malha.visible) return;
    const fase = faseEm(instante);
    uniforms.uForca.value = forca;
    // Três ondas rápidas e pequenas: o ar quente, sem clarões fortes.
    uniforms.uCintila.value = 1 + 0.06 * ondaEm(fase, 211) + 0.05 * ondaEm(fase, 137, 1.3) + 0.04 * ondaEm(fase, 59, 2.1);
    // Pelos binóculos, o brilho cresce menos do que a imagem: o que se amplia é
    // a luz espalhada, e não o vidro, que continua minúsculo.
    const escala = (uGrelha.value.y / LINHAS_DE_REFERENCIA) * Math.sqrt(ampliacao);
    uniforms.uEscala.value = escala;
    uniforms.uMeiaLado.value = escala * RAIOS * 1.15;
  };
}
