import { cn } from "@/lib/utils";

/** Letras em blocos: cada "#" é um quadrado da grelha. */
const GLYPHS: Record<string, string[]> = {
  "<": ["...#", "..#.", ".#..", "#...", ".#..", "..#.", "...#"],
  "/": ["...#", "...#", "..#.", "..#.", ".#..", ".#..", "#..."],
  ">": ["#...", ".#..", "..#.", "...#", "..#.", ".#..", "#..."],
  R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
  i: ["#", ".", "#", "#", "#", "#", "#"],
  c: ["....", "....", ".###", "#...", "#...", "#...", ".###"],
  a: ["....", "....", "###.", "...#", ".###", "#..#", ".###"],
  r: ["...", "...", "#.#", "##.", "#..", "#..", "#.."],
  d: ["...#", "...#", ".###", "#..#", "#..#", "#..#", ".###"],
  o: ["....", "....", ".##.", "#..#", "#..#", "#..#", ".##."],
  t: [".#.", ".#.", "###", ".#.", ".#.", ".#.", ".##"],
};

const TEXT = "<RicardoRato/>";
const ROWS = 7;
const SHADOW = 0.4;

function buildLogo() {
  let x = 0;
  let symbols = "";
  let letters = "";

  for (const char of TEXT) {
    const glyph = GLYPHS[char];
    let path = "";
    glyph.forEach((row, y) => {
      for (const run of row.matchAll(/#+/g)) {
        path += `M${x + run.index} ${y}h${run[0].length}v1h-${run[0].length}z`;
      }
    });
    if ("</>".includes(char)) symbols += path;
    else letters += path;
    x += glyph[0].length + 1;
  }

  return { symbols, letters, width: x - 1 };
}

const { symbols, letters, width } = buildLogo();

interface TerminalLogoProps {
  className?: string;
}

/**
 * O logótipo <RicardoRato/> em blocos, com as cores do original. É decorativo.
 * Em SVG porque a fonte carregada não tem caracteres de bloco e desalinhava-os.
 */
export function TerminalLogo({ className }: TerminalLogoProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${width + SHADOW} ${ROWS + SHADOW}`}
      shapeRendering="crispEdges"
      className={cn("h-auto w-full", className)}
    >
      <g transform={`translate(${SHADOW} ${SHADOW})`} opacity={0.35}>
        <path d={symbols} className="fill-primary" />
        <path d={letters} fill="white" />
      </g>
      <path d={symbols} className="fill-primary" />
      <path d={letters} fill="white" />
    </svg>
  );
}
