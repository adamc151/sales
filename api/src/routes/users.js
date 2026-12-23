import express from "express";

const PASSWORD_RESET_URL = "https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode";

export default ({ User }) => {
  const router = express.Router();

  router.get("/user", (req, res) => {
    const { staffEmail, isOwner, email, shopName, shop_id } = req;
    res.json({ staffEmail, isOwner, email, shopName, shop_id });
  });

  router.post("/addUser", async (req, res) => {
    if (!req.body) {
      return res.status(400).json({ error: "Request body is missing" });
    }

    await User.create({
      email: req.email,
      joined: new Date(),
      shops: [{ shopName: req.body.shopName, shop_id: crypto.randomUUID() }],
    });
    res.status(201).json({ message: "User added" });
  });

  router.post("/addStaffUser", async (req, res) => {
    if (!req.body) {
      return res.status(400).json({ error: "Request body is missing" });
    }

    await User.updateOne(
      { "shops.shop_id": req.shop_id },
      { $set: { "shops.$.staffEmail": req.body.email } }
    );
    res.status(201).json({ message: "User added" });
  });

  router.get("/resetPassword", async (req, res) => {
    const apiKey = encodeURIComponent(req.header("API-KEY") ?? "");
    const response = await fetch(`${PASSWORD_RESET_URL}?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestType: "PASSWORD_RESET", email: req.email }),
    });
    if (!response.ok) {
      throw new Error(`Password reset failed with status ${response.status}`);
    }
    res.status(201).json({ message: "Password Reset" });
  });

  router.put("/changeShopName", async (req, res) => {
    if (!req.body?.shopName) {
      return res.status(400).json({ error: "Request body is missing shopName" });
    }

    const { shopName } = req.body;
    await User.updateOne(
      { "shops.shop_id": req.shop_id },
      { $set: { "shops.$.shopName": shopName } }
    );
    res.status(201).json({ shopName });
  });

  return router;
};
