import express from "express";

export default ({ TillFloat }) => {
  const router = express.Router();

  router.get("/tillfloat", async (req, res) => {
    res.json(await TillFloat.find({ shop_id: req.shop_id }));
  });

  router.post("/tillfloat", async (req, res) => {
    if (!req.body) {
      return res.status(400).json({ error: "Request body is missing" });
    }

    const { value, dateTime } = req.body;
    await TillFloat.updateOne(
      { shop_id: req.shop_id },
      { $set: { value, dateTime } },
      { upsert: true }
    );
    res.status(201).json(await TillFloat.find({ shop_id: req.shop_id }));
  });

  return router;
};
