# Andoit

**Describe something you want to build and see its parts around you in mixed reality.** Andoit is a free, open-source web app for Meta Quest 3 (it also runs in any desktop browser).

- Type a project. An AI lists the components, with 3D models, estimated or real prices and purchase links.
- Move, rotate and resize the parts with your hands or controllers.
- Publish the project so people can fund it, once or every month, from 1 € or $1.
- Creators must upload a video next to the finished project. If they don't, contributions are returned.
- If the money isn't raised in 4 years, it is returned or each contributor is asked to agree to more time.
- 11 languages. Works with Claude, ChatGPT, Grok, Ollama, OpenRouter, Hugging Face or any OpenAI-compatible service.

## Try it

Open **https://blasllavero.com/andoit/** on a Quest 3, a computer or a phone. Nothing to install. It runs entirely in your browser: connect an AI to create your own projects, or try the built-in examples. Keys stay in that browser.

Accounts, published projects and donations need the server below.

## Accounts on GitHub Pages with Supabase

The static page can have accounts, groups, comments, messages and simulated donations without a server of your own.

1. Create a project in Supabase, open **SQL Editor**, paste [`supabase/schema.sql`](supabase/schema.sql) and run it.
2. Write the project URL and its **publishable** key in [`public/cloud.json`](public/cloud.json). Never put a secret key there.
3. Sign up in the app and run `select andoit.admin('your@email')` in the SQL Editor to review new projects.

Finished-project videos are YouTube links. Real payments still need the Node server below.

## Put it online with accounts (Node server)

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/blas-llavero/andoit)

`render.yaml` creates the web service with a persistent disk and a random administrator PIN. After the first deploy, find `ACCESS_PIN` in the service's Environment tab, sign in to Andoit, open **My designs and the headset → I'm an administrator** and enter it once. Each person signs up and connects their own AI. Donations stay simulated until you add Stripe keys.

To send visitors from the project page to your server, write its address in `server.json`.

## Run the server

You need [Node.js](https://nodejs.org) 20.12 or later. There is nothing else to install.

```
node server.js
```

Open `http://localhost:3000` on the computer, or the `https://` address it prints on the headset. Without an AI configured you get built-in examples.

Without Stripe keys, contributions are simulated and no money moves. **Fundraising for other people is regulated, and Stripe requires approval for it.** Read the guide before going live.

Full guide (Spanish): [LEEME.md](LEEME.md) · Tests: `npm test`

## License

[MIT](LICENSE) © 2026 Blas Llavero Ruiz
