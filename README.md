# Vila dos Blocos

Jogo educativo 3D (low poly) que ensina crianças de 5 a 12 anos a usar mouse, teclado e a digitar em português do Brasil.

React 19 + Three.js + Vite + Tailwind 4, instalável como PWA.

```bash
npm install --legacy-peer-deps
npm run dev      # http://localhost:3000
npm run build
npm run lint     # checagem de tipos
```

- `src/world`: mundo 3D (vila central + 7 ilhas)
- `src/minigames`: minigames por ilha (`useIdleTimer` centraliza a dica por inatividade)
- `src/learning`: currículo (`curriculum.json`) e dificuldade adaptativa
- `src/ui`: HUD, telas e painel dos pais. Botões usam `.btn` + `.btn-neutral|info|warn|danger|success` (veja `src/index.css`)
