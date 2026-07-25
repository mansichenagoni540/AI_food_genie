import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchCartItems,
  removeItemFromCart,
  updateCartQuantity,
} from "../../redux/actions/cartActions";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faIndianRupee,
  faTrash,
  faCreditCard,
  faMobileScreen,
  faCheckCircle,
  faTimesCircle,
  faMapMarkerAlt,
  faCity,
  faGlobe,
  faPhone,
} from "@fortawesome/free-solid-svg-icons";
import { payment, processUpiPayment, createOrder } from "../../redux/actions/orderActions";
import { clearCart } from "../../redux/slices/cartSlice";
import { toast } from "react-toastify";

const Cart = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const { cartItems, restaurant } = useSelector((state) => state.cart);
  const { loading: paymentLoading } = useSelector((state) => state.order);
  const { isAuthenticated, user } = useSelector((state) => state.user);

  // Payment modal states
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedMethod, setSelectedMethod] = useState(""); // "card" | "upi"
  const [upiId, setUpiId] = useState("");
  const [upiStep, setUpiStep] = useState("input"); // "input" | "confirm" | "success"
  const [upiTxnRef, setUpiTxnRef] = useState("");
  const [upiError, setUpiError] = useState("");

  // Delivery details for UPI order creation
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [country, setCountry] = useState("India");
  const [phoneNo, setPhoneNo] = useState("");

  useEffect(() => {
    if (user && user.phoneNumber && !phoneNo) {
      setPhoneNo(user.phoneNumber);
    }
  }, [user, phoneNo]);

  useEffect(() => {
    dispatch(fetchCartItems());
  }, [dispatch]);

  const totalAmount = cartItems
    .reduce((acc, item) => acc + item.quantity * (item.foodItem?.price || 0), 0)
    .toFixed(2);

  const removeCartItemHandler = (id) => {
    dispatch(removeItemFromCart(id));
    toast.success("Item removed from cart");
  };

  const increaseQty = (id, quantity, stock) => {
    const newQty = quantity + 1;
    if (newQty > stock) {
      toast.error("Exceeded stock limit");
      return;
    }
    dispatch(updateCartQuantity(id, newQty));
  };

  const decreaseQty = (id, quantity) => {
    if (quantity > 1) {
      dispatch(updateCartQuantity(id, quantity - 1));
    } else {
      toast.error("Minimum quantity reached");
    }
  };

  const openPaymentModal = () => {
    if (!isAuthenticated) {
      toast.error("Please login to proceed");
      navigate("/users/login");
      return;
    }
    setSelectedMethod("");
    setUpiId("");
    setUpiStep("input");
    setUpiError("");
    setShowPaymentModal(true);
  };

  const closePaymentModal = () => {
    setShowPaymentModal(false);
    setSelectedMethod("");
    setUpiStep("input");
    setUpiError("");
  };

  // Stripe checkout
  const handleStripeCheckout = () => {
    dispatch(payment(cartItems, restaurant));
    closePaymentModal();
  };

  // UPI - validate and show confirm step
  const handleUpiSubmit = () => {
    setUpiError("");
    if (!upiId || !upiId.includes("@")) {
      setUpiError("Please enter a valid UPI ID (e.g. name@upi)");
      return;
    }
    if (!address || !city || !postalCode || !country || !phoneNo) {
      setUpiError("Please fill in all delivery details");
      return;
    }
    setUpiStep("confirm");
  };

  // UPI - confirm payment
  const handleUpiConfirm = async () => {
    const result = await dispatch(
      processUpiPayment(upiId, totalAmount, cartItems, restaurant)
    );
    if (result?.success) {
      setUpiTxnRef(result.data.upiTxnRef);
      
      // Dispatch order creation
      await dispatch(createOrder({
        paymentMethod: "UPI",
        deliveryInfo: {
          address,
          city,
          postalCode,
          country,
          phoneNo
        },
        paymentInfo: {
          id: result.data.upiTxnRef,
          status: "succeeded"
        },
        itemsPrice: totalAmount,
        deliveryCharge: 55.00,
        finalTotal: (parseFloat(totalAmount) + 55).toFixed(2)
      }));

      dispatch(clearCart());
      setUpiStep("success");
      toast.success("UPI Payment successful! 🎉");
    } else {
      setUpiError(result?.error || "UPI payment failed. Try again.");
      setUpiStep("input");
    }
  };



  return (
    <>
      {/* ─── Payment Method Modal ─── */}
      {showPaymentModal && (
        <div className="payment-modal-overlay" onClick={closePaymentModal}>
          <div
            className="payment-modal-box"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="payment-modal-header">
              <h3>💳 Choose Payment Method</h3>
              <button className="payment-modal-close" onClick={closePaymentModal}>✕</button>
            </div>

            {/* Order Total */}
            <div className="payment-total-badge">
              <FontAwesomeIcon icon={faIndianRupee} />
              &nbsp;{totalAmount} &nbsp;|&nbsp; {cartItems.length} item(s)
            </div>

            {/* Method Selection */}
            {!selectedMethod && (
              <div className="payment-methods">
                <button
                  className="payment-method-btn card-btn"
                  onClick={() => setSelectedMethod("card")}
                >
                  <FontAwesomeIcon icon={faCreditCard} size="2x" />
                  <div>
                    <strong>Card / Net Banking</strong>
                    <p>Pay securely via Stripe</p>
                  </div>
                </button>

                <button
                  className="payment-method-btn upi-btn"
                  onClick={() => setSelectedMethod("upi")}
                >
                  <span className="upi-logo">UPI</span>
                  <div>
                    <strong>UPI Payment</strong>
                    <p>GPay, PhonePe, Paytm &amp; more</p>
                  </div>
                </button>
              </div>
            )}

            {/* ─── Stripe Flow ─── */}
            {selectedMethod === "card" && (
              <div className="payment-flow">
                <p className="payment-desc">
                  You will be redirected to Stripe's secure checkout page.
                </p>
                <button
                  className="pay-now-btn stripe-pay-btn"
                  onClick={handleStripeCheckout}
                  disabled={paymentLoading}
                >
                  {paymentLoading ? "Redirecting..." : "Pay ₹" + totalAmount + " via Card"}
                </button>
                <button className="back-btn" onClick={() => setSelectedMethod("")}>← Back</button>
              </div>
            )}

            {/* ─── UPI Flow ─── */}
            {selectedMethod === "upi" && upiStep === "input" && (
              <div className="payment-flow">
                <div className="upi-apps-row">
                  {[
                    { name: "GPay", emoji: "🟢" },
                    { name: "PhonePe", emoji: "🟣" },
                    { name: "Paytm", emoji: "🔵" },
                    { name: "BHIM", emoji: "🟠" },
                  ].map((app) => (
                    <div key={app.name} className="upi-app-chip">
                      {app.emoji} {app.name}
                    </div>
                  ))}
                </div>

                <label className="upi-label">Enter Your UPI ID</label>
                <div className="upi-input-wrap mb-2">
                  <FontAwesomeIcon icon={faMobileScreen} className="upi-icon" />
                  <input
                    type="text"
                    className="upi-input"
                    placeholder="yourname@upi"
                    value={upiId}
                    onChange={(e) => { setUpiId(e.target.value); setUpiError(""); }}
                  />
                </div>

                <label className="upi-label">Delivery Address</label>
                <div className="upi-input-wrap mb-2">
                  <FontAwesomeIcon icon={faMapMarkerAlt} className="upi-icon" />
                  <input
                    type="text"
                    className="upi-input"
                    placeholder="Street Address"
                    value={address}
                    onChange={(e) => { setAddress(e.target.value); setUpiError(""); }}
                  />
                </div>

                <div className="row mb-2" style={{ margin: "0 -5px" }}>
                  <div className="col-6" style={{ padding: "0 5px" }}>
                    <div className="upi-input-wrap">
                      <FontAwesomeIcon icon={faCity} className="upi-icon" />
                      <input
                        type="text"
                        className="upi-input"
                        placeholder="City"
                        value={city}
                        onChange={(e) => { setCity(e.target.value); setUpiError(""); }}
                      />
                    </div>
                  </div>
                  <div className="col-6" style={{ padding: "0 5px" }}>
                    <div className="upi-input-wrap">
                      <FontAwesomeIcon icon={faGlobe} className="upi-icon" />
                      <input
                        type="text"
                        className="upi-input"
                        placeholder="Postal Code"
                        value={postalCode}
                        onChange={(e) => { setPostalCode(e.target.value); setUpiError(""); }}
                      />
                    </div>
                  </div>
                </div>

                <div className="row mb-2" style={{ margin: "0 -5px" }}>
                  <div className="col-6" style={{ padding: "0 5px" }}>
                    <div className="upi-input-wrap">
                      <FontAwesomeIcon icon={faGlobe} className="upi-icon" />
                      <input
                        type="text"
                        className="upi-input"
                        placeholder="Country"
                        value={country}
                        onChange={(e) => { setCountry(e.target.value); setUpiError(""); }}
                      />
                    </div>
                  </div>
                  <div className="col-6" style={{ padding: "0 5px" }}>
                    <div className="upi-input-wrap">
                      <FontAwesomeIcon icon={faPhone} className="upi-icon" />
                      <input
                        type="text"
                        className="upi-input"
                        placeholder="Phone Number"
                        value={phoneNo}
                        onChange={(e) => { setPhoneNo(e.target.value); setUpiError(""); }}
                      />
                    </div>
                  </div>
                </div>

                {upiError && <p className="upi-error">{upiError}</p>}

                <button className="pay-now-btn upi-pay-btn" onClick={handleUpiSubmit}>
                  Verify &amp; Pay ₹{totalAmount}
                </button>
                <button className="back-btn" onClick={() => setSelectedMethod("")}>← Back</button>
              </div>
            )}

            {selectedMethod === "upi" && upiStep === "confirm" && (
              <div className="payment-flow upi-confirm">
                <div className="upi-confirm-icon">📲</div>
                <h4>Confirm Payment</h4>
                <p className="upi-confirm-detail">
                  Paying <strong>₹{totalAmount}</strong> to{" "}
                  <strong>{restaurant?.name || "Restaurant"}</strong>
                </p>
                <div className="upi-confirm-id">
                  UPI ID: <strong>{upiId}</strong>
                </div>
                <p className="upi-confirm-note">
                  A payment request will be sent to your UPI app. Please approve it there.
                </p>
                <button
                  className="pay-now-btn upi-pay-btn"
                  onClick={handleUpiConfirm}
                  disabled={paymentLoading}
                >
                  {paymentLoading ? "Processing..." : "✅ Confirm & Pay"}
                </button>
                <button className="back-btn" onClick={() => setUpiStep("input")}>← Change UPI ID</button>
              </div>
            )}

            {selectedMethod === "upi" && upiStep === "success" && (
              <div className="payment-flow upi-success">
                <FontAwesomeIcon icon={faCheckCircle} size="4x" className="success-icon" />
                <h4>Payment Successful!</h4>
                <p>Your UPI payment was completed.</p>
                <div className="upi-txn-ref">
                  Transaction ID: <strong>{upiTxnRef}</strong>
                </div>
                <button
                  className="pay-now-btn"
                  onClick={() => { closePaymentModal(); navigate("/eats/orders/me/myOrders"); }}
                >
                  View My Orders
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ─── Cart Page ─── */}
      {cartItems.length === 0 ? (
        <div className="empty-cart">
          <div className="empty-cart-icon">🛒</div>
          <h2>Your Cart is Empty</h2>
          <p>Add some delicious food to get started!</p>
          <button className="btn btn-success" onClick={() => navigate("/")}>
            Browse Restaurants
          </button>
        </div>
      ) : (
        <>
          <h2 className="mt-5">
            Your Cart: <b>{cartItems.length} items</b>
          </h2>
          <h3 className="mt-2">
            Restaurant: <b>{restaurant?.name}</b>
          </h3>

          <div className="row d-flex justify-content-between cartt">
            <div className="col-12 col-lg-8">
              {cartItems.map((item) => (
                <div className="cart-item" key={item._id}>
                  <div className="row align-items-center">
                    <div className="col-4 col-lg-3">
                      <img
                        src={item.foodItem?.images?.[0]?.url}
                        alt={item.foodItem?.name || "Food Item"}
                        height="90"
                        width="115"
                        style={{ borderRadius: "8px", objectFit: "cover" }}
                      />
                    </div>

                    <div className="col-5 col-lg-3">
                      <strong>{item.foodItem?.name || "Unknown Item"}</strong>
                    </div>

                    <div className="col-4 col-lg-2 mt-4 mt-lg-0">
                      <p id="card_item_price">
                        <FontAwesomeIcon icon={faIndianRupee} size="xs" />
                        {item.foodItem?.price || 0}
                      </p>
                    </div>

                    <div className="col-4 col-lg-3 mt-4 mt-lg-0">
                      <div className="stockCounter d-inline">
                        <span
                          className="btn btn-danger minus"
                          onClick={() => decreaseQty(item.foodItem?._id, item.quantity)}
                        >
                          −
                        </span>
                        <input
                          type="number"
                          className="form-control count d-inline"
                          value={item.quantity}
                          readOnly
                        />
                        <span
                          className="btn btn-primary plus"
                          onClick={() => increaseQty(item.foodItem?._id, item.quantity, item.foodItem?.stock || 0)}
                        >
                          +
                        </span>
                      </div>
                    </div>

                    <div className="col-4 col-lg-1 mt-4 mt-lg-0">
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => removeCartItemHandler(item.foodItem?._id)}
                      >
                        <FontAwesomeIcon icon={faTrash} />
                      </button>
                    </div>
                  </div>
                  <hr />
                </div>
              ))}
            </div>

            {/* Order Summary */}
            <div className="col-12 col-lg-3 my-4">
              <div id="order_summary">
                <h4>Order Summary</h4>
                <hr />
                <p>
                  Items:{" "}
                  <span className="order-summary-values">
                    {cartItems.reduce((acc, item) => acc + Number(item.quantity), 0)} (Units)
                  </span>
                </p>
                <p>
                  Subtotal:
                  <span className="order-summary-values">
                    <FontAwesomeIcon icon={faIndianRupee} size="xs" />
                    {totalAmount}
                  </span>
                </p>
                <p>
                  Delivery Charge:
                  <span className="order-summary-values">₹55.00</span>
                </p>
                <hr />
                <p>
                  <strong>Total:</strong>
                  <span className="order-summary-values">
                    <strong>
                      <FontAwesomeIcon icon={faIndianRupee} size="xs" />
                      {(parseFloat(totalAmount) + 55).toFixed(2)}
                    </strong>
                  </span>
                </p>
                <hr />

                {/* Payment Buttons */}
                <button
                  id="checkout_btn"
                  className="btn btn-block"
                  style={{
                    background: "linear-gradient(135deg, #be521f, #e07043)",
                    color: "white",
                    borderRadius: "2rem",
                    marginTop: "1rem",
                    padding: "0.7rem",
                    fontWeight: "bold",
                    border: "none",
                    width: "100%",
                  }}
                  onClick={openPaymentModal}
                >
                  🔒 Proceed to Pay
                </button>

                <div className="payment-badges">
                  <span className="pay-badge">💳 Card</span>
                  <span className="pay-badge">📱 UPI</span>
                  <span className="pay-badge">🏦 Net Banking</span>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
};

export default Cart;