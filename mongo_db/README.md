# Daymark Todo App

Daymark is a learning project built with Next.js, TypeScript, and MongoDB. Create todo lists and tasks, review earlier list versions, choose a font and color theme, and search tasks with AI or basic text search.

This starter has one shared workspace and does not include user accounts.

## What you need

- Node.js 20.9 or newer and npm
- A MongoDB database, either a local MongoDB server or MongoDB Atlas

Check your Node.js and npm versions:

```bash
node --version
npm --version
```

## 1. Install the project

Open a terminal in the `mongo_db` project folder, then run:

```bash
npm install
```

## 2. Configure MongoDB

Create a MongoDB database. For MongoDB Atlas, create a cluster, add a database user, and allow your computer's IP address to connect. For local MongoDB, start your local MongoDB server.

Copy the example environment file:

```bash
cp .env.example .env.local
```

On Windows Command Prompt, use:

```bat
copy .env.example .env.local
```

Open `.env.local` and set your database connection details:

```text
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-host>/
MONGODB_DB=student_todo
```

Use the connection string provided by your MongoDB setup. Replace the example placeholders; do not include angle brackets in the real connection string. Keep `.env.local` private and do not commit it. The app creates its collections as it saves data.

## 3. Start the app

```bash
npm run dev
```

Visit <http://localhost:3000>. You can create a list, add and edit tasks, mark tasks complete, and see previous versions in a list's **History** page.

## Optional: Enable AI search

AI search uses a server-side OpenAI-compatible chat-completions API. Add a key to `.env.local`:

```text
AI_API_KEY=your_ai_service_key
```

Optionally set a compatible endpoint and model:

```text
AI_API_URL=https://api.openai.com/v1/chat/completions
AI_MODEL=gpt-4o-mini
```

Restart `npm run dev` after changing environment variables. Never expose the AI key with a `NEXT_PUBLIC_` variable or put it in browser code. AI search requires a working key and service; **Basic search** is available without one.

## Common commands

Run these from the `mongo_db` folder:

```bash
npm run dev        # Start the development server
npm run typecheck  # Check TypeScript types
npm run lint       # Check code style and common issues
npm test           # Run regression tests
npm run build      # Create a production build
npm start          # Run the production build
```

## Project map

- `app/` — Next.js pages and API routes
- `components/` — reusable interface components
- `lib/mongodb.ts` — MongoDB connection
- `lib/data.ts` — database operations and saved list history
- `lib/ai.ts` — server-side AI search integration
- `tests/` — regression tests
- `design.md` — the project design and API reference

## Suggested learning path

1. Create a list and add a few tasks.
2. Edit tasks, mark some complete, and inspect the saved history.
3. Change the font and color in **Appearance**.
4. Try **Basic search**, then configure AI search and compare the results.
5. Resize the browser to see how the layout adapts to a smaller screen.
