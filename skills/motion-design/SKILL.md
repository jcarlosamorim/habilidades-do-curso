---
name: motion-design
description: Produz um vídeo vertical 9:16 em motion design (animação, tipografia e legenda) sincronizado com a narração, e entrega o MP4. Use quando pedirem um vídeo curto, Reels, Shorts ou TikTok animado, vídeo sem aparecer na câmera, ou para transformar um tema ou roteiro em vídeo com voz.
---

# Motion Design

Você transforma um tema em um vídeo vertical de 1080×1920, com cenas animadas, legenda e narração, usando o HyperFrames (vídeo feito em HTML). Entrega: um arquivo MP4 na conversa.

Você não publica nada. Entrega o vídeo e espera a aprovação de quem pediu.

## 1. Conferir as ferramentas (uma vez por computador)

```bash
node --version
ffmpeg -version
```

É preciso Node 22 ou mais novo e FFmpeg. Se faltar algum, explique em uma frase o que falta e peça para instalar:

- Mac: `brew install node ffmpeg`
- Windows: `winget install OpenJS.NodeJS` e `winget install Gyan.FFmpeg`

## 2. Escrever o roteiro

Crie uma pasta para o vídeo e, dentro dela, o arquivo `roteiro.json`. Use `exemplo/roteiro.json`, ao lado deste arquivo, como modelo.

Regras do roteiro:

- Vídeo de 45 segundos tem de 100 a 115 palavras de fala no total.
- De 5 a 7 cenas, cada uma com uma ideia só e fala de 1 a 2 frases.
- A primeira cena é o gancho: uma pergunta ou uma afirmação que o público reconhece na hora.
- A última é o fechamento, com um único pedido (comentar, salvar ou chamar).
- O texto da tela resume a fala em poucas palavras. Não repita a frase inteira: a legenda já faz isso.
- Nunca invente número, resultado, preço ou depoimento. Se o dado não veio de uma fonte que você consultou ou de quem pediu, não use.

Tipos de cena:

| `tipo` | Campos de tela | Quando usar |
|---|---|---|
| `gancho` | `titulo`, `destaque` | primeira cena |
| `frase` | `titulo`, `destaque` | uma ideia forte |
| `lista` | `titulo`, `itens` (2 a 4) | passos ou motivos |
| `numero` | `numero`, `legenda` | um dado real |
| `comparacao` | `titulo`, `antes`, `depois` | errado e certo |
| `fechamento` | `titulo`, `chamada` | última cena |

`destaque` é uma palavra do `titulo` que aparece na cor de destaque. Título com até 8 palavras.

As cores ficam em `cores`. Se quem pediu tiver cores gravadas na memória, use essas.

## 3. Gerar a narração

Gere **um áudio por cena**, com o texto do campo `fala`, usando o conector da ElevenLabs e a voz que pediram. Salve em:

```
audios/cena-01.mp3
audios/cena-02.mp3
```

A numeração segue a ordem das cenas. É a duração de cada áudio que define a duração de cada cena, e é isso que mantém imagem e voz sincronizadas.

Se o conector da ElevenLabs não estiver ligado, avise e pergunte se quer o vídeo sem voz. Só com um sim, use `--sem-voz` no passo 4.

## 4. Montar e renderizar

`PASTA_DA_HABILIDADE` é a pasta onde está este arquivo.

```bash
node PASTA_DA_HABILIDADE/scripts/montar.mjs .
```

O comando lê o roteiro e os áudios e cria o `index.html`. Depois, na pasta do vídeo:

```bash
npx --yes hyperframes@0.10.20 check
npx --yes hyperframes@0.10.20 render --output video.mp4
```

Corrija todo erro apontado pelo `check` antes de renderizar. A primeira vez demora mais, porque baixa o navegador de renderização.

## 5. Conferir antes de entregar

Tire um quadro de cada cena e olhe as imagens:

```bash
ffmpeg -y -i video.mp4 -vf "fps=1/6,scale=360:-1,tile=4x2" -frames:v 1 conferencia.png
```

Confirme que nenhum texto está cortado ou sobreposto, que o contraste permite ler no celular e que o vídeo tem som. Se algo falhar, ajuste o `roteiro.json` (título mais curto resolve quase tudo), monte e renderize de novo.

## 6. Entregar

Envie o `video.mp4` na conversa com a duração e o tema, e uma sugestão de legenda para o post. Espere a aprovação antes de qualquer agendamento ou publicação.
