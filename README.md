# sales

React client (`client`) and Express API (`api`), deployed together as one Cloudflare Worker. Data is stored in MongoDB and sign-in is handled by Firebase.

## Local development

Requires the Node version in `.nvmrc` and a MongoDB instance.

1. Copy `api/.dev.vars.example` to `api/.dev.vars` and fill it in.
2. Create `client/.env` with the `REACT_APP_FIREBASE_*` values used in `client/src/components/Authentication/firebase.js`.
3. Install and build the client: `cd client && npx yarn@1 install --ignore-engines && npm run build`
4. Run the API on port 8787: `cd api && npm install && npm run dev`
5. Run the client with live reload: `cd client && npm start`

Run the API tests with `npm test` in `api`.

## Deployment

There are two separate Workers. Each command builds the client with that environment's Firebase values, then deploys it with that environment's secrets.

| Command (run in `api`) | Client values | Worker secrets |
|---|---|---|
| `npm run deploy:e2e` | `client/.env.venti-e2e` | `api/.dev.vars` |
| `npm run deploy:production` | `client/.env.production` | `api/.dev.vars.production` |

These files are not committed. `MONGODB_URI` must include the database name.
