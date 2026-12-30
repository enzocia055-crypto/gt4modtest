# GT4 Mods Store

Réplica local funcional da loja **GT4 Mods Store** (GT4 Revisited), com as quatro áreas do site original:

- **Loja** — grade de mods, busca, categorias, detalhe do mod, avaliação por estrelas, download com contagem, edição e remoção dos próprios mods.
- **Preparar 3D** — leitura de modelos `.glb` (ou `.zip` com `.glb` dentro), análise de triângulos/materiais/texturas/LODs/medidas, avisos, foto de capa, especificações do carro e geração do pacote ZIP do mod (`.ini`, README, modelo, aro genérico e imagens), com download ou publicação direta na loja.
- **Publicar** — formulário completo de publicação (capa, nome, autor, versão, categoria, descrição e arquivo do mod) com envio do arquivo em partes de 6 MB (limite de 64 MB).
- **Conta** — criação de perfil sem senha (usuário, nome de exibição, avatar e idioma), edição de perfil, preferência de idioma, meus mods, minhas avaliações e saída da conta.

O visual segue o site original: tema claro/escuro automático, destaque verde-lima, botões azuis, navegação inferior fixa e seletor **PT/EN** com os mesmos textos.

## Como rodar

Requisitos: **Node.js 18 ou superior**. Não há dependências para instalar nem etapa de build.

```powershell
cd "C:\Users\User\Desktop\GT4 Project"
npm start
```

Ou diretamente:

```powershell
node server.js
```

Depois abra <http://localhost:3000>.

- A porta padrão é `3000`; para trocar use a variável de ambiente `PORT` (ex.: `$env:PORT=8080; node server.js`).
- O servidor escuta em `0.0.0.0`, então também pode ser aberto pelo celular na mesma rede usando o IP do computador.

## Dados e persistência

Tudo é salvo localmente na pasta `data/`:

| Caminho | Conteúdo |
| --- | --- |
| `data/seed/` | Capas e arquivos originais dos 4 mods de exemplo (não apagar) |
| `data/db.json` | Mods, avaliações, contas e contadores |
| `data/covers/` | Capas e avatares enviados |
| `data/files/` | Arquivos dos mods publicados |
| `data/tmp/chunks/` | Partes temporárias do envio em partes |

No primeiro início, o servidor cria `data/db.json` e copia os mods de exemplo de `data/seed/`. Para **zerar a loja** e voltar ao estado inicial, pare o servidor e apague `data/db.json`, `data/covers/`, `data/files/` e `data/tmp/`; eles serão recriados a partir de `data/seed/`.

O idioma (`pt`/`en`), o identificador anônimo do aparelho e o token da conta ficam no `localStorage` e em cookie do navegador, como no site original.

## Estrutura do projeto

```
GT4 Project/
├─ server.js              servidor HTTP sem dependências + API + armazenamento
├─ package.json           script "start" (node server.js)
├─ public/
│  ├─ index.html
│  ├─ styles.css          estilos (tema claro/escuro)
│  ├─ assets/
│  └─ js/
│     ├─ app.js           aplicativo da loja (estado, telas e eventos)
│     ├─ api.js           chamadas à API local
│     ├─ core-pkg.js      logica 3D/pacote/rodas/ini original
│     ├─ i18n.js          textos PT/EN originais
│     └─ utils.js         ícones, imagens, download e upload em partes
└─ data/                  banco e arquivos (criado/atualizado em tempo de execução)
```

## API local

Todas as operações usam `POST` com JSON:

- `POST /api/list-mods` — lista os mods (com `accountToken` e `actorId` opcionais)
- `POST /api/rate` — avalia um mod de 1 a 5 estrelas
- `POST /api/delete-mod` — remove um mod do próprio autor
- `POST /api/update-mod` — edita um mod do próprio autor
- `POST /api/upload-chunk` / `POST /api/publish-mod` — envio em partes e publicação
- `POST /api/track-download` e `GET /api/download/:id` — contagem e download do arquivo
- `POST /api/create-account`, `/api/get-account`, `/api/update-account` — conta sem senha
