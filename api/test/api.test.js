import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair } from "jose";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { createTokenVerifier } from "../src/auth.js";
import { createModels } from "../src/models.js";

const PROJECT_ID = "test-project";
const OWNER_A = "owner-a@example.com";
const STAFF_A = "staff-a@example.com";
const OWNER_B = "owner-b@example.com";

let mongo, connection, models, server, baseUrl, privateKey;

const createToken = (email, { audience = PROJECT_ID, expiresAt = "1h", key = privateKey } = {}) =>
  new SignJWT({ email })
    .setProtectedHeader({ alg: "RS256", kid: "test" })
    .setSubject("uid")
    .setIssuer(`https://securetoken.google.com/${PROJECT_ID}`)
    .setAudience(audience)
    .setIssuedAt()
    .setExpirationTime(expiresAt)
    .sign(key);

const request = async (method, path, { email, token, body } = {}) => {
  const idToken = token ?? (email && (await createToken(email)));
  const response = await fetch(`${baseUrl}/api${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(idToken && { "X-Firebase-ID-Token": idToken }),
    },
    body: body && JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
};

before(async () => {
  const keyPair = await generateKeyPair("RS256");
  privateKey = keyPair.privateKey;
  const publicKey = { ...(await exportJWK(keyPair.publicKey)), kid: "test", alg: "RS256" };

  mongo = await MongoMemoryServer.create();
  connection = await mongoose.createConnection(mongo.getUri()).asPromise();
  models = createModels(connection);

  const verifyToken = createTokenVerifier(PROJECT_ID, createLocalJWKSet({ keys: [publicKey] }));
  await new Promise((resolve) => {
    server = createApp({ models, verifyToken }).listen(0, resolve);
  });
  baseUrl = `http://localhost:${server.address().port}`;
});

after(async () => {
  server?.close();
  await connection?.close();
  await mongo?.stop();
});

beforeEach(async () => {
  await connection.dropDatabase();
  await models.User.create([
    { email: OWNER_A, shops: [{ shop_id: "a", shopName: "Shop A", staffEmail: STAFF_A }] },
    { email: OWNER_B, shops: [{ shop_id: "b", shopName: "Shop B" }] },
  ]);
});

test("rejects missing, malformed, expired, mis-signed and wrong-project tokens", async () => {
  const { privateKey: otherKey } = await generateKeyPair("RS256");
  const tokens = [
    "nonsense",
    await createToken(OWNER_A, { expiresAt: "-1h" }),
    await createToken(OWNER_A, { key: otherKey }),
    await createToken(OWNER_A, { audience: "another-project" }),
  ];

  assert.equal((await request("GET", "/items")).status, 401);
  for (const token of tokens) {
    const response = await request("GET", "/items", { token });
    assert.equal(response.status, 401);
    assert.deepEqual(response.body, { error: "Not Authorized" });
  }
});

test("a new user can only sign up", async () => {
  const email = "new@example.com";
  assert.equal((await request("GET", "/items", { email })).status, 401);
  assert.equal(
    (await request("POST", "/addUser", { email, body: { shopName: "New" } })).status,
    201
  );

  const { body } = await request("GET", "/user", { email });
  assert.equal(body.shopName, "New");
  assert.equal(body.isOwner, true);
  assert.ok(body.shop_id);
});

test("an owner can add, edit and remove their own items", async () => {
  const added = await request("POST", "/additem", { email: OWNER_A, body: { value: 10 } });
  assert.equal(added.status, 201);

  const id = added.body._id;
  const edited = await request("PUT", `/editItem?item_id=${id}`, {
    email: OWNER_A,
    body: { value: 20, breakdown: { lenses: 5 } },
  });
  assert.equal(edited.body.value, 20);
  assert.equal(edited.body.breakdown.lenses, 5);

  assert.equal((await request("DELETE", `/removeitem?id=${id}`, { email: OWNER_A })).status, 200);
  assert.deepEqual((await request("GET", "/items", { email: OWNER_A })).body, []);
});

test("a shop cannot edit or remove another shop's items", async () => {
  const item = await models.Item.create({ value: 10, shop_id: "a" });

  const edited = await request("PUT", `/editItem?item_id=${item.id}`, {
    email: OWNER_B,
    body: { value: 1 },
  });
  const removed = await request("DELETE", `/removeitem?id=${item.id}`, { email: OWNER_B });

  assert.equal(edited.status, 404);
  assert.equal(removed.status, 404);
  assert.equal((await models.Item.findById(item.id)).value, 10);
});

test("a shop cannot write items into another shop", async () => {
  const item = await models.Item.create({ value: 10, shop_id: "b" });
  const email = OWNER_B;

  await request("POST", "/additem", { email, body: { value: 1, shop_id: "a" } });
  await request("POST", "/additems", { email, body: [{ value: 1, shop_id: "a" }] });
  await request("PUT", `/editItem?item_id=${item.id}`, { email, body: { shop_id: "a" } });
  await request("PUT", `/editItem?item_id=${item.id}`, {
    email,
    body: { $set: { shop_id: "a" } },
  });

  assert.equal(await models.Item.countDocuments({ shop_id: "a" }), 0);
  assert.equal(await models.Item.countDocuments({ shop_id: "b" }), 3);
});

test("a shop cannot remove another shop's team member", async () => {
  await request("POST", "/addTeamMember", { email: OWNER_A, body: { name: "Sam" } });
  const [member] = (await request("GET", "/getTeam", { email: OWNER_A })).body;
  const path = `/deleteTeamMember?id=${member.id}`;

  assert.equal((await request("DELETE", path, { email: OWNER_B })).status, 404);
  assert.equal((await request("GET", "/getTeam", { email: OWNER_A })).body.length, 1);
  assert.equal((await request("DELETE", path, { email: OWNER_A })).status, 200);
  assert.deepEqual((await request("GET", "/getTeam", { email: OWNER_A })).body, []);
});

test("staff only see today's items, owners see everything", async () => {
  await models.Item.create([
    { value: 1, shop_id: "a", dateTime: new Date("2020-01-01") },
    { value: 2, shop_id: "a", dateTime: new Date() },
    { value: 3, shop_id: "b", dateTime: new Date() },
  ]);

  const values = async (email) =>
    (await request("GET", "/items", { email })).body.map(({ value }) => value);
  assert.deepEqual(await values(STAFF_A), [2]);
  assert.deepEqual(await values(OWNER_A), [1, 2]);
});

test("a long sales history is returned complete and in date order", async () => {
  for (const count of [499, 500, 1001]) {
    await models.Item.deleteMany({});
    await models.Item.insertMany(
      Array.from({ length: count }, (_, i) => ({
        value: count - i,
        shop_id: "a",
        dateTime: new Date(Date.UTC(2020, 0, 1, 0, count - i)),
      }))
    );

    const { body } = await request("GET", "/items", { email: OWNER_A });
    assert.deepEqual(
      body.map(({ value }) => value),
      Array.from({ length: count }, (_, i) => i + 1)
    );
  }
});

test("notifications can be added by staff but only read and cleared by the owner", async () => {
  await request("POST", "/addNotification", { email: STAFF_A, body: { message: "Hi" } });

  assert.equal((await request("GET", "/notifications", { email: STAFF_A })).status, 403);
  assert.equal((await request("DELETE", "/clearNotifications", { email: STAFF_A })).status, 403);
  assert.equal((await request("GET", "/notifications", { email: OWNER_A })).body.length, 1);
  await request("DELETE", "/clearNotifications", { email: OWNER_A });
  assert.deepEqual((await request("GET", "/notifications", { email: OWNER_A })).body, []);
});

test("the till float is created once and then updated", async () => {
  await request("POST", "/tillfloat", { email: OWNER_A, body: { value: 50 } });
  await request("POST", "/tillfloat", { email: OWNER_A, body: { value: 75 } });

  const { body } = await request("GET", "/tillfloat", { email: OWNER_A });
  assert.deepEqual(body.map(({ value }) => value), [75]);
});

test("shop settings only change the caller's shop", async () => {
  const email = OWNER_B;
  await request("PUT", "/changeShopName", { email, body: { shopName: "Renamed" } });
  await request("POST", "/addStaffUser", { email, body: { email: "staff-b@example.com" } });

  const shopB = (await request("GET", "/user", { email })).body;
  const shopA = (await request("GET", "/user", { email: OWNER_A })).body;
  assert.equal(shopB.shopName, "Renamed");
  assert.equal(shopB.staffEmail, "staff-b@example.com");
  assert.equal(shopA.shopName, "Shop A");
  assert.equal(shopA.staffEmail, STAFF_A);
});

test("vouchers are readable, and unknown paths return 404", async () => {
  assert.equal((await request("GET", "/vouchers", { email: OWNER_A })).status, 200);
  assert.equal((await request("GET", "/nope", { email: OWNER_A })).status, 404);
});
