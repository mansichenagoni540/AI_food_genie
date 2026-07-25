const { GoogleGenerativeAI } = require("@google/generative-ai");
const catchAsyncErrors = require("../middlewares/catchAsyncErrors");

// High-quality simulated fallback generator if no API key is provided
const generateFallbackDescription = (name, category, spiceLevel, price) => {
  const cat = (category || "").toLowerCase();
  const itemName = (name || "").toLowerCase();
  
  let baseDesc = "";
  if (cat.includes("dessert") || itemName.includes("sweet") || itemName.includes("cake") || itemName.includes("ice cream") || itemName.includes("pudding")) {
    baseDesc = `Indulge in our exquisite ${name}, a heavenly sweet creation crafted with premium ingredients, perfect for satisfying your dessert cravings.`;
  } else if (cat.includes("drink") || cat.includes("beverage") || itemName.includes("juice") || itemName.includes("shake") || itemName.includes("tea") || itemName.includes("coffee")) {
    baseDesc = `Refresh yourself with our chilling and freshly prepared ${name}, a perfect companion to your meal.`;
  } else if (cat.includes("starter") || cat.includes("appetizer") || itemName.includes("fry") || itemName.includes("kabab") || itemName.includes("samosa") || itemName.includes("tikka")) {
    baseDesc = `Kickstart your meal with our crispy and delicious ${name}, seasoned with house-special aromatic spices and grilled/fried to perfection.`;
  } else if (itemName.includes("biryani") || itemName.includes("rice") || itemName.includes("pulao")) {
    baseDesc = `Savor the rich, traditional flavors of our slow-cooked ${name}, featuring long-grain basmati rice infused with premium saffron and aromatic secret spices.`;
  } else {
    baseDesc = `Savor the rich, deep flavors of our signature ${name}, prepared fresh daily using local ingredients and authentic culinary techniques.`;
  }
  
  let extras = [];
  if (spiceLevel && spiceLevel !== "None") {
    extras.push(`featuring a balanced ${spiceLevel.toLowerCase()} spice level`);
  }
  if (price) {
    extras.push(`offered at ₹${price}`);
  }
  
  if (extras.length > 0) {
    baseDesc += ` Delightfully prepared, ${extras.join(" and ")}.`;
  }
  
  return baseDesc;
};

// POST /api/v1/ai/generate-food-ai
exports.generateFoodDescription = catchAsyncErrors(async (req, res, next) => {
  const { name, category, spiceLevel, price } = req.body;

  if (!name) {
    return res.status(400).json({
      success: false,
      message: "Please provide a name for the food item",
    });
  }

  // Use Gemini API if key is present
  if (process.env.GEMINI_API_KEY) {
    try {
      const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
      const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

      const prompt = `Write a mouth-watering, appealing culinary description for a restaurant menu item.
Item Name: ${name}
Category: ${category || "Main"}
Spice Level: ${spiceLevel || "Medium"}
Price: ₹${price || 0}

Keep the description concise (around 20-30 words), engaging, and highlighting its appeal. Just return the description text directly without any extra commentary.`;

      const result = await model.generateContent(prompt);
      const description = result.response.text().trim();

      return res.status(200).json({
        success: true,
        data: {
          description,
          method: "Gemini AI"
        }
      });
    } catch (apiError) {
      console.error("Gemini API Error, falling back to simulated generator:", apiError.message);
    }
  }

  // Fallback to high-quality simulated description
  const description = generateFallbackDescription(name, category, spiceLevel, price);
  return res.status(200).json({
    success: true,
    data: {
      description,
      method: "Simulated AI"
    }
  });
});
