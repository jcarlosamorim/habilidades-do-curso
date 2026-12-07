#!/usr/bin/env node
// Monta o index.html do HyperFrames a partir de roteiro.json e audios/cena-NN.mp3.
// Uso: node montar.mjs <pasta-do-video> [--sem-voz]
import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { execFileSync } from "node:child_process";

const args = process.argv.slice(2);
const semVoz = args.includes("--sem-voz");
const pasta = resolve(args.find((a) => !a.startsWith("--")) ?? ".");

const parar = (msg) => {
  console.error(`ERRO: ${msg}`);
  process.exit(1);
};

const arquivoRoteiro = join(pasta, "roteiro.json");
if (!existsSync(arquivoRoteiro)) parar(`não achei ${arquivoRoteiro}`);
let roteiro;
try {
  roteiro = JSON.parse(readFileSync(arquivoRoteiro, "utf8"));
} catch (e) {
  parar(`roteiro.json não é um JSON válido: ${e.message}`);
}
const cenas = roteiro.cenas ?? [];
if (!cenas.length) parar("o roteiro não tem cenas");

const cor = (valor, padrao) => (/^#[0-9a-fA-F]{6}$/.test(valor ?? "") ? valor : padrao);
const cores = {
  fundo: cor(roteiro.cores?.fundo, "#0b1220"),
  texto: cor(roteiro.cores?.texto, "#f8fafc"),
  destaque: cor(roteiro.cores?.destaque, "#22d3ee"),
};

const esc = (t) => String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const n3 = (x) => Math.round(x * 1000) / 1000;
const palavras = (t) => String(t ?? "").trim().split(/\s+/).filter(Boolean);

mkdirSync(join(pasta, "assets"), { recursive: true });

const duracaoDoAudio = (arquivo) => {
  try {
    const saida = execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", arquivo]);
    const d = Number(String(saida).trim());
    if (d > 0) return d;
  } catch {
    parar(`o ffprobe (parte do FFmpeg) não conseguiu ler ${arquivo}`);
  }
  parar(`áudio sem duração: ${arquivo}`);
};

let inicio = 0;
const linhaDoTempo = cenas.map((cena, i) => {
  const nome = `cena-${String(i + 1).padStart(2, "0")}.mp3`;
  const origem = join(pasta, "audios", nome);
  if (!palavras(cena.fala).length) parar(`a cena ${i + 1} está sem "fala"`);
  let voz = null;
  let fala;
  if (existsSync(origem)) {
    copyFileSync(origem, join(pasta, "assets", nome));
    fala = duracaoDoAudio(origem);
    voz = `assets/${nome}`;
  } else if (semVoz) {
    fala = Math.max(2.5, palavras(cena.fala).length / 2.5);
  } else {
    parar(`falta audios/${nome}. Gere o áudio da cena ${i + 1} (ou use --sem-voz, se pediram vídeo mudo).`);
  }
  const duracao = n3(fala + (i === cenas.length - 1 ? 1.2 : 0.35));
  const item = { ...cena, i: i + 1, inicio: n3(inicio), duracao, fala_s: fala, voz };
  inicio = n3(inicio + duracao);
  return item;
});
const total = inicio;

const tamanho = (texto, grande) => {
  const n = String(texto ?? "").length;
  if (n <= 18) return grande;
  if (n <= 34) return Math.round(grande * 0.82);
  if (n <= 55) return Math.round(grande * 0.66);
  return Math.round(grande * 0.54);
};

const titulo = (cena, grande) => {
  const alvo = String(cena.destaque ?? "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const spans = palavras(cena.titulo)
    .map((p) => {
      const igual = alvo && p.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "") === alvo;
      return `<span class="palavra${igual ? " forte" : ""}">${esc(p)}</span>`;
    })
    .join(" ");
  return `<h1 class="titulo" style="font-size:${tamanho(cena.titulo, grande)}px">${spans}</h1>`;
};

const corpo = (cena) => {
  switch (cena.tipo) {
    case "lista":
      return `${titulo(cena, 88)}<ul class="lista">${(cena.itens ?? [])
        .slice(0, 4)
        .map((t, k) => `<li class="item"><b>${k + 1}</b><span>${esc(t)}</span></li>`)
        .join("")}</ul>`;
    case "numero":
      return `<div class="numero" style="font-size:${String(cena.numero ?? "").length > 4 ? 200 : 320}px">${esc(cena.numero)}</div><p class="apoio">${esc(cena.legenda)}</p>`;
    case "comparacao":
      return `${titulo(cena, 80)}<div class="cartao antes">${esc(cena.antes)}</div><div class="cartao depois">${esc(cena.depois)}</div>`;
    case "fechamento":
      return `${titulo(cena, 112)}<div class="botao">${esc(cena.chamada)}</div>`;
    case "gancho":
      return `<div class="risco"></div>${titulo(cena, 136)}`;
    default:
      return `<div class="risco"></div>${titulo(cena, 124)}`;
  }
};

// Legenda: grupos de até 4 palavras, com tempo proporcional ao número de letras.
const legendas = [];
for (const cena of linhaDoTempo) {
  const grupos = [];
  let atual = [];
  for (const p of palavras(cena.fala)) {
    atual.push(p);
    if (atual.length === 4 || atual.join(" ").length >= 20 || /[.!?;:]$/.test(p)) {
      grupos.push(atual.join(" "));
      atual = [];
    }
  }
  if (atual.length) grupos.push(atual.join(" "));
  const letras = grupos.reduce((s, g) => s + g.length, 0);
  let t = cena.inicio;
  for (const g of grupos) {
    const d = (cena.fala_s * g.length) / letras;
    legendas.push({ texto: g, inicio: n3(t), duracao: n3(Math.max(0.2, d - 0.01)) });
    t += d;
  }
}

const secoes = linhaDoTempo
  .map((c) => `<section id="cena-${c.i}" class="clip cena" data-start="${c.inicio}" data-duration="${c.duracao}" data-track-index="1"><div class="miolo">${corpo(c)}</div></section>`)
  .join("\n      ");
const caixasLegenda = legendas
  .map((l, k) => `<div id="leg-${k + 1}" class="clip legenda" data-start="${l.inicio}" data-duration="${l.duracao}" data-track-index="2"><span>${esc(l.texto)}</span></div>`)
  .join("\n      ");
const vozes = linhaDoTempo
  .filter((c) => c.voz)
  .map((c) => `<audio id="voz-${c.i}" src="${c.voz}" data-start="${c.inicio}" data-duration="${n3(c.fala_s)}" data-track-index="3" data-volume="1"></audio>`)
  .join("\n      ");

let musica = "";
const origemMusica = join(pasta, "audios", "musica.mp3");
if (existsSync(origemMusica)) {
  copyFileSync(origemMusica, join(pasta, "assets", "musica.mp3"));
  const d = n3(Math.min(total, duracaoDoAudio(origemMusica)));
  musica = `<audio id="musica" src="assets/musica.mp3" data-start="0" data-duration="${d}" data-track-index="4" data-volume="0.12"></audio>`;
}

const animacoes = linhaDoTempo.map((c) => ({ i: c.i, t: c.inicio, d: c.duracao, tipo: c.tipo }));

const html = `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1080, height=1920" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js" integrity="sha384-XmJ9SoHtVOHoQUcKvFAzVXwdkKo1Ie3bhmSoIAkcdsHGaIrVJIkmozyq0FJeb/Ly" crossorigin="anonymous"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: 1080px; height: 1920px; overflow: hidden; background: ${cores.fundo}; }
      #root { position: relative; width: 1080px; height: 1920px; overflow: hidden; background: ${cores.fundo}; color: ${cores.texto}; font-family: Montserrat; }
      .bola { position: absolute; border-radius: 50%; background: ${cores.destaque}; opacity: 0.08; }
      #bola-a { width: 900px; height: 900px; left: -380px; top: -250px; }
      #bola-b { width: 700px; height: 700px; left: 640px; top: 1340px; }
      .cena { position: absolute; left: 0; top: 340px; width: 980px; height: 740px; display: flex; align-items: center; justify-content: center; }
      .miolo { width: 740px; display: flex; flex-direction: column; align-items: flex-start; gap: 44px; }
      .titulo { font-weight: 900; line-height: 1.08; letter-spacing: -0.02em; }
      .palavra { display: inline-block; }
      .forte, .numero { color: ${cores.destaque}; }
      .risco { width: 180px; height: 18px; background: ${cores.destaque}; transform-origin: left center; }
      .numero { font-weight: 900; line-height: 1; max-width: 740px; }
      .apoio { font-size: 64px; font-weight: 700; line-height: 1.2; }
      .lista { list-style: none; display: flex; flex-direction: column; gap: 28px; width: 100%; }
      .item { display: flex; align-items: center; gap: 32px; font-size: 50px; font-weight: 700; line-height: 1.2; }
      .item b { flex: 0 0 92px; height: 92px; border-radius: 24px; display: flex; align-items: center; justify-content: center; background: ${cores.destaque}; color: ${cores.fundo}; font-weight: 900; }
      .cartao { width: 100%; border-radius: 36px; padding: 36px 40px; font-size: 46px; font-weight: 700; line-height: 1.22; border: 6px solid ${cores.texto}; }
      .antes { opacity: 0.55; text-decoration: line-through; }
      .depois { border-color: ${cores.destaque}; }
      .botao { align-self: stretch; text-align: center; border-radius: 32px; padding: 44px; font-size: 54px; font-weight: 900; background: ${cores.destaque}; color: ${cores.fundo}; }
      .legenda { position: absolute; left: 120px; top: 1090px; width: 740px; text-align: center; font-size: 48px; font-weight: 700; line-height: 1.25; }
      .legenda span { display: inline-block; padding: 14px 30px; border-radius: 20px; background: rgba(0, 0, 0, 0.62); color: #ffffff; }
      #assinatura { position: absolute; left: 120px; top: 280px; font-size: 34px; font-weight: 700; opacity: 0.7; }
      #barra { position: absolute; left: 0; top: 0; width: 1080px; height: 14px; background: ${cores.destaque}; transform-origin: left center; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${total}" data-width="1080" data-height="1920">
      <div id="bola-a" class="bola" data-layout-allow-overflow></div>
      <div id="bola-b" class="bola" data-layout-allow-overflow></div>
      <div id="barra"></div>
      <div id="assinatura">${esc(roteiro.marca)}</div>
      ${secoes}
      ${caixasLegenda}
      ${vozes}
      ${musica}
    </div>
    <script>
      const cenas = ${JSON.stringify(animacoes)};
      const total = ${total};
      const tl = gsap.timeline({ paused: true });
      tl.fromTo("#barra", { scaleX: 0 }, { scaleX: 1, duration: total, ease: "none" }, 0);
      tl.fromTo("#bola-a", { x: 0, y: 0 }, { x: 160, y: 220, duration: total, ease: "sine.inOut" }, 0);
      tl.fromTo("#bola-b", { x: 0, y: 0 }, { x: -200, y: -180, duration: total, ease: "sine.inOut" }, 0);
      for (const c of cenas) {
        const raiz = "#cena-" + c.i + " ";
        const entra = (seletor, de, quando, passo) => {
          const alvos = document.querySelectorAll(raiz + seletor);
          if (!alvos.length) return;
          tl.fromTo(alvos, { opacity: 0, ...de }, { opacity: seletor === ".antes" ? 0.55 : 1, x: 0, y: 0, scale: 1, duration: 0.45, ease: "power3.out", stagger: passo || 0 }, c.t + quando);
        };
        tl.fromTo(raiz + ".miolo", { scale: 0.97 }, { scale: 1.03, duration: c.d, ease: "none" }, c.t);
        entra(".risco", { scale: 0.2 }, 0, 0);
        entra(".palavra", { y: 70 }, 0.05, 0.07);
        entra(".numero", { scale: 0.5 }, 0.05, 0);
        entra(".apoio", { y: 50 }, 0.4, 0);
        entra(".item", { x: -90 }, 0.6, Math.max(0.3, (c.d - 1.6) / 4));
        entra(".antes", { x: -90 }, 0.5, 0);
        entra(".depois", { x: 90 }, Math.max(0.9, c.d * 0.45), 0);
        entra(".botao", { y: 90 }, 0.7, 0);
      }
      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = tl;
      tl.seek(0);
    </script>
  </body>
</html>
`;

writeFileSync(join(pasta, "index.html"), html);
console.log(`index.html criado: ${cenas.length} cenas, ${total.toFixed(1)} s${linhaDoTempo.some((c) => !c.voz) ? " (há cenas sem voz)" : ""}.`);
