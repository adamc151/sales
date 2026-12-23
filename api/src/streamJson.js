import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

const BATCH_SIZE = 500;

async function* toJsonArray(cursor) {
  let batch = [];
  let prefix = "[";

  for await (const doc of cursor) {
    batch.push(JSON.stringify(doc));
    if (batch.length === BATCH_SIZE) {
      yield prefix + batch.join(",");
      prefix = ",";
      batch = [];
    }
  }

  if (batch.length) {
    yield prefix + batch.join(",");
    prefix = ",";
  }
  yield prefix === "[" ? "[]" : "]";
}

// A shop's full sales history can exceed a Worker's memory limit if it is loaded all at once.
export const streamJsonArray = async (res, query) => {
  const cursor = query.lean().cursor({ batchSize: BATCH_SIZE });
  res.type("json");
  await pipeline(Readable.from(toJsonArray(cursor), { highWaterMark: 1 }), res);
};
