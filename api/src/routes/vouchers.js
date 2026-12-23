import express from "express";

export default ({ Voucher }) => {
  const router = express.Router();

  router.get("/vouchers", async (req, res) => {
    res.json(await Voucher.find({}));
  });

  return router;
};
