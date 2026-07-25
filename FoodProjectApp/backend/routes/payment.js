const express = require("express");
const router = express.Router();
const authController = require("../controllers/authController");

const {
  processPayment,
  sendStripeApi,
  processUpiPayment,
} = require("../controllers/paymentController");

router.route("/payment/process").post(authController.protect, processPayment);
router.route("/stripeapi").get(authController.protect, sendStripeApi);
router.route("/payment/upi").post(authController.protect, processUpiPayment);


module.exports = router;
