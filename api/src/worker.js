import { createServer } from "node:http";
import { DurableObject } from "cloudflare:workers";
import { httpServerHandler } from "cloudflare:node";
import mongoose from "mongoose";
import { createApp } from "./app.js";
import { createTokenVerifier } from "./auth.js";
import { createModels } from "./models.js";

// Workers cannot reuse a socket across requests, so the database connection lives in a Durable Object.
export class Api extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);

    const connection = mongoose.createConnection(env.MONGODB_URI, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
    });
    connection.asPromise().catch((err) => {
      console.error("Database connection failed:", err.message);
      ctx.abort("Database connection failed");
    });

    const app = createApp({
      models: createModels(connection),
      verifyToken: createTokenVerifier(env.FIREBASE_PROJECT_ID),
    });
    this.handler = httpServerHandler(createServer(app));
  }

  fetch(request) {
    return this.handler.fetch(request, this.env, this.ctx);
  }
}

export default {
  fetch(request, env) {
    return env.API.getByName("api", { locationHint: "weur" }).fetch(request);
  },
};
