import express from "express";

export default ({ TeamMember }) => {
  const router = express.Router();

  router.get("/getTeam", async (req, res) => {
    const teamMembers = await TeamMember.find({ shop_id: req.shop_id });
    res.json(teamMembers.map(({ id, name, shop_id }) => ({ id, name, shop_id })));
  });

  router.post("/addTeamMember", async (req, res) => {
    if (!req.body) {
      return res.status(400).json({ error: "Request body is missing" });
    }

    await TeamMember.create({ name: req.body.name, shop_id: req.shop_id });
    res.status(201).json({ message: "Team member added" });
  });

  router.delete("/deleteTeamMember", async (req, res) => {
    if (!req.query.id) {
      return res.status(400).json({ error: "missing URL param: id" });
    }

    const teamMember = await TeamMember.findOneAndUpdate(
      { _id: req.query.id, shop_id: req.shop_id },
      { shop_id: "" },
      { returnDocument: "after" }
    );
    if (!teamMember) {
      return res.status(404).json({ error: "Team member not found" });
    }
    res.json(teamMember);
  });

  return router;
};
