const catchAsyncErrors = require("../middlewares/catchAsyncErrors")

const dotenv = require("dotenv")
dotenv.config({path:"./config/config.env"})

const stripe =require("stripe")(process.env.STRIPE_SECRET_KEY)
console.log("KEY",process.env.STRIPE_SECRET_KEY)


//process paymnet api
exports.processPayment = catchAsyncErrors(async(req,res,next)=>{
    console.log("PAYMENT - Request body:", req.body);
    console.log("PAYMENT - User:", req.user);

    //create stripe checkout session
    const session = await stripe.checkout.sessions.create({
        customer_email: req.user.email,
        phone_number_collection:{
            enabled:true
        },
        line_items: req.body.items.map((item) =>({
            price_data:{
                currency:"inr",
                product_data:{
                    name:item.foodItem.name,
                    images:[item.foodItem.images[0].url],
                },
                //rs 100 becomes 10000 paise
                unit_amount: item.foodItem.price * 100
            },
             quantity:item.quantity
        })),
        mode:"payment",
        shipping_address_collection:{
            allowed_countries:["US", "IN"]
        },
        shipping_options:[
            {
                shipping_rate_data:{
                    display_name:"Delivery Charges",
                    type:"fixed_amount",
                    fixed_amount:{
                        amount:5500, //amount in paise (5500 => 55INR)
                        currency:"inr"
                    },
                    delivery_estimate:{
                        minimum:{
                            unit:"hour",
                            value:1
                        },
                        maximum:{
                            unit:"hour",
                            value:3
                        }
                    }
                }
            }
        ],
        success_url:`${process.env.FRONTEND_URL}/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${process.env.FRONTEND_URL}/cart`
    });
    console.log("PAYMENT - Stripe session created:", session.url);
    res.status(200).json({url:session.url})
})

//send stripe api key
exports.sendStripeApi = catchAsyncErrors(async(req,res,next)=>{
res.status(200).json({
    stripeApiKey: process.env.STRIPE_API_KEY
})
})

// UPI Payment - simulate confirmation and return orderId reference
exports.processUpiPayment = catchAsyncErrors(async (req, res, next) => {
    const { upiId, totalAmount, items, restaurant } = req.body;

    if (!upiId || !upiId.includes("@")) {
        return res.status(400).json({ success: false, message: "Invalid UPI ID. Must contain @" });
    }

    // Generate a fake UPI transaction reference (in production this comes from payment gateway)
    const upiTxnRef = "UPI" + Date.now() + Math.floor(Math.random() * 10000);

    res.status(200).json({
        success: true,
        message: "UPI Payment initiated successfully",
        upiTxnRef,
        upiId,
        totalAmount,
        paymentMethod: "UPI"
    });
})