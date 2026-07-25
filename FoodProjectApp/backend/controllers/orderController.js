const Order = require("../models/order");
const FoodItem = require("../models/foodItem");
const Cart = require("../models/cartModel");
const { ObjectId } = require("mongodb");
const ErrorHandler = require("../utils/errorHandler");
const catchAsyncErrors = require("../middlewares/catchAsyncErrors");
const dotenv = require("dotenv");

//setting up config file
dotenv.config({ path: "./config/config.env" });
const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);

// Create a new order   =>  /api/v1/order/new
exports.newOrder = catchAsyncErrors(async (req, res, next) => {
  const { session_id, deliveryInfo, paymentInfo, itemsPrice, taxPrice, deliveryCharge, finalTotal, paymentMethod } = req.body;

  const cart = await Cart.findOne({ user: req.user._id })
    .populate({
      path: "items.foodItem",
      select: "name price images",
    })
    .populate({
      path: "restaurant",
      select: "name",
    });

  if (!cart) {
    return next(new ErrorHandler("No cart found for this user", 404));
  }

  let finalDeliveryInfo;
  let finalPaymentInfo;
  let finalItemsPrice;
  let finalDeliveryCharge = 55;
  let finalTotalAmt;

  if (session_id) {
    const session = await stripe.checkout.sessions.retrieve(session_id, {
      expand: ["customer"],
    });

    finalDeliveryInfo = {
      address:
        session.shipping_details.address.line1 +
        " " +
        (session.shipping_details.address.line2 || ""),
      city: session.shipping_details.address.city,
      phoneNo: session.customer_details.phone,
      postalCode: session.shipping_details.address.postal_code,
      country: session.shipping_details.address.country,
    };

    finalPaymentInfo = {
      id: session.payment_intent,
      status: session.payment_status,
    };

    finalDeliveryCharge = session.shipping_cost ? (+session.shipping_cost.amount_subtotal / 100) : 0;
    finalItemsPrice = +session.amount_subtotal / 100;
    finalTotalAmt = +session.amount_total / 100;
  } else if (paymentMethod === "UPI") {
    finalDeliveryInfo = deliveryInfo;
    finalPaymentInfo = paymentInfo;
    finalItemsPrice = Number(itemsPrice);
    finalDeliveryCharge = Number(deliveryCharge);
    finalTotalAmt = Number(finalTotal);
  } else {
    return next(new ErrorHandler("Invalid order creation request", 400));
  }

  let orderItems = cart.items.map((item) => ({
    name: item.foodItem.name,
    quantity: item.quantity,
    image: item.foodItem.images?.[0]?.url || "/images/placeholder.png",
    price: item.foodItem.price,
    fooditem: item.foodItem._id,
  }));

  const order = await Order.create({
    orderItems,
    deliveryInfo: finalDeliveryInfo,
    paymentInfo: finalPaymentInfo,
    deliveryCharge: finalDeliveryCharge,
    itemsPrice: finalItemsPrice,
    finalTotal: finalTotalAmt,
    user: req.user.id,
    restaurant: cart.restaurant._id,
    paidAt: Date.now(),
  });

  await Cart.findOneAndDelete({ user: req.user._id });

  res.status(200).json({
    success: true,
    order,
  });
});

// Get single order   =>   /api/v1/orders/:id
exports.getSingleOrder = catchAsyncErrors(async (req, res, next) => {
  const order = await Order.findById(req.params.id)
    .populate("user", "name email")
    .populate("restaurant")
    .exec();

  if (!order) {
    return next(new ErrorHandler("No Order found with this ID", 404));
  }

  res.status(200).json({
    success: true,
    order,
  });
});

// Get logged in user orders   =>   /api/v1/orders/me
exports.myOrders = catchAsyncErrors(async (req, res, next) => {
  // Get the user ID from req.user
  const userId = new ObjectId(req.user._id);
  console.log("MY ORDERS - User ID:", userId);
  // Find orders for the specific user using the retrieved user ID
  const orders = await Order.find({ user: userId })
    .populate("user", "name email")
    .populate("restaurant")
    .exec();

  console.log("MY ORDERS - Found orders:", orders.length);
  res.status(200).json({
    success: true,
    orders,
  });
});

// Get all orders - ADMIN  =>   /api/v1/admin/orders/
exports.allOrders = catchAsyncErrors(async (req, res, next) => {
  const orders = await Order.find();

  let totalAmount = 0;

  orders.forEach((order) => {
    totalAmount += order.finalTotal;
  });

  res.status(200).json({
    success: true,
    totalAmount,
    orders,
  });
});
