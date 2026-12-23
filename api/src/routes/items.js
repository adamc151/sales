import express from "express";
import { streamJsonArray } from "../streamJson.js";

export default ({ Item }) => {
  const router = express.Router();

  router.get("/items", async (req, res) => {
    if (req.isOwner) {
      return streamJsonArray(res, Item.find({ shop_id: req.shop_id }).sort({ dateTime: 1 }));
    }

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    await streamJsonArray(
      res,
      Item.find({ shop_id: req.shop_id, dateTime: { $gt: startOfToday } })
    );
  });

  router.post("/additem", async (req, res) => {
    if (!req.body) {
      return res.status(400).json({ error: "Request body is missing" });
    }
    if (!req.body.value || req.body.value <= 0) {
      return res.status(400).json({ error: "Cannot have value zero or negative" });
    }

    res.status(201).json(await Item.create({ ...req.body, shop_id: req.shop_id }));
  });

  router.put("/editItem", async (req, res) => {
    if (!req.query.item_id) {
      return res.status(400).json({ error: "missing URL param: item_id" });
    }
    if (!req.body) {
      return res.status(400).json({ error: "Request body is missing" });
    }

    const item = await Item.findOneAndUpdate(
      { _id: req.query.item_id, shop_id: req.shop_id },
      { $set: { ...req.body, shop_id: req.shop_id } },
      { returnDocument: "after" }
    );
    if (!item) {
      return res.status(404).json({ error: "Item not found" });
    }
    res.status(201).json(item);
  });

  router.post("/additems", async (req, res) => {
    if (!Array.isArray(req.body)) {
      return res.status(400).json({ error: "Request body must be a list of items" });
    }

    const items = req.body.map((item) => ({ ...item, shop_id: req.shop_id }));
    res.status(201).json(await Item.insertMany(items));
  });

  router.delete("/removeitem", async (req, res) => {
    if (!req.query.id) {
      return res.status(400).json({ error: "missing URL param: id" });
    }

    const item = await Item.findOneAndDelete({ _id: req.query.id, shop_id: req.shop_id });
    if (!item) {
      return res.status(404).json({ error: "Item not found" });
    }
    res.json(item);
  });

  return router;
};
