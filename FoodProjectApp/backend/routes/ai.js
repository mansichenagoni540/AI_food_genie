const express = require("express");
const router = express.Router();

const { generateFoodDescription } = require("../controllers/aiController");
const { protect } = require("../controllers/authController");
const { authorizeRoles } = require("../middlewares/authorizeRoles");

router.route("/ai/generate-food-ai").post(protect, authorizeRoles("admin"), generateFoodDescription);

module.exports = router;
