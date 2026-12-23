import express from "express";

const ownerOnly = (req, res, next) => {
  if (!req.isOwner) {
    return res.status(403).json({ error: "Not Authorized Account" });
  }
  next();
};

export default ({ Notification }) => {
  const router = express.Router();

  router.get("/notifications", ownerOnly, async (req, res) => {
    res.json(await Notification.find({ shop_id: req.shop_id }));
  });

  router.post("/addNotification", async (req, res) => {
    if (!req.body) {
      return res.status(400).json({ error: "Request body is missing" });
    }

    res.status(201).json(await Notification.create({ ...req.body, shop_id: req.shop_id }));
  });

  router.delete("/clearNotifications", ownerOnly, async (req, res) => {
    res.json(await Notification.deleteMany({ shop_id: req.shop_id }));
  });

  return router;
};
