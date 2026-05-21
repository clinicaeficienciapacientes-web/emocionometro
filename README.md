# 🧠 Emocionômetro — Firebase + Netlify

## Arquitetura
- **Frontend:** React + Vite → hospedado no **Netlify**
- **Banco de dados:** **Firebase Firestore** (NoSQL na nuvem do Google)

---

## Estrutura dos dados no Firestore

```
patients/                          ← coleção
  {patientId}/                     ← documento do paciente
    name: "Maria Silva"
    objective: "Reduzir ansiedade"
    since: "2026-05-20T..."

    weeks/                         ← subcoleção
      2026-05-18/                  ← documento da semana (data da segunda)
        payload: { mon:{...}, tue:{...}, ..., reflection:{...} }
        updated_at: "2026-05-20T..."
```

---

## PASSO 1 — Configurar o Firebase

### 1a. Habilitar o Firestore
1. Acesse **console.firebase.google.com** e abra seu projeto
2. No menu lateral: **Build → Firestore Database**
3. Clique em **"Create database"**
   - Modo: **"Start in test mode"** (muda depois com as regras abaixo)
   - Localização: `southamerica-east1` (São Paulo)
4. Clique em **"Enable"**

### 1b. Configurar as regras de segurança
1. No Firestore → aba **"Rules"**
2. Substitua o conteúdo pelo arquivo `firestore.rules` deste projeto
3. Clique em **"Publish"**

### 1c. Pegar as credenciais do app
1. Em **Configurações do projeto** (ícone ⚙️) → **"Geral"**
2. Role até **"Seus apps"** → clique no app web (ou crie um com `</>`)
3. Copie o objeto `firebaseConfig`:
   ```js
   apiKey: "AIzaSy..."
   authDomain: "seu-projeto.firebaseapp.com"
   projectId: "seu-projeto"
   storageBucket: "seu-projeto.appspot.com"
   messagingSenderId: "123456789"
   appId: "1:123456789:web:abc..."
   ```

---

## PASSO 2 — Configurar localmente

```bash
# Instalar dependências
npm install

# Criar arquivo de variáveis de ambiente
cp .env.example .env
```

Edite o `.env` com os valores do Firebase:
```
VITE_FIREBASE_API_KEY=AIzaSy...
VITE_FIREBASE_AUTH_DOMAIN=seu-projeto.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=seu-projeto
VITE_FIREBASE_STORAGE_BUCKET=seu-projeto.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789
VITE_FIREBASE_APP_ID=1:123456789:web:abc123
```

Testar:
```bash
npm run dev
# Acesse http://localhost:5173
```

---

## PASSO 3 — Deploy no Netlify

### Via GitHub (recomendado)
```bash
git init
git add .
git commit -m "primeiro commit"
git branch -M main
git remote add origin https://github.com/SEU_USUARIO/emocionometro.git
git push -u origin main
```

No painel do Netlify:
1. **Add new site → Import from Git → GitHub**
2. Selecione o repositório
3. Build settings (já configurado no `netlify.toml`):
   - Build command: `npm run build`
   - Publish directory: `dist`
4. **"Show advanced" → Add variable** — adicione as 6 variáveis:

| Variável | Valor |
|----------|-------|
| `VITE_FIREBASE_API_KEY` | `AIzaSy...` |
| `VITE_FIREBASE_AUTH_DOMAIN` | `projeto.firebaseapp.com` |
| `VITE_FIREBASE_PROJECT_ID` | `seu-projeto` |
| `VITE_FIREBASE_STORAGE_BUCKET` | `projeto.appspot.com` |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | `123456789` |
| `VITE_FIREBASE_APP_ID` | `1:123:web:abc` |

5. **Deploy site** ✅

---

## Atualizações futuras
```bash
git add . && git commit -m "update" && git push
# Netlify redeploy automático em ~1 min
```
