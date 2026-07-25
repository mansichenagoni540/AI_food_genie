//schema 
const mongoose = require('mongoose');

const validator = require('validator');

const bcrypt = require("bcryptjs");

const jwt = require('jsonwebtoken');

const crypto = require('crypto');
// step 2 create schema

const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, "Please enter your name"],
        maxlength: [30, "Name cannot exceed 30 characters"],
    },
    email: {
        type: String,
        required: [true, "Please enter your email"],
        unique: true,
        lowercase: true,
        validate: [validator.isEmail, "Please enter a valid email"],
    },
    password: {
        type: String,
        required: [true, "Please enter your password"],
        minlength: [6, "Password must be at least 6 characters"],
        select: false,
    },
    passwordConfirm: {
        type: String,
        required: [true, "Please confirm your password"],
        validate: {
            validator: function (el) {
                return el === this.password;
            },
            message: "Passwords do not match",
        },
    },
    role: {
        type: String,
        enum: ["user", "admin"],
        default: "user",

    },
    phoneNumber: {
        type: String,
        required: true, 
        match: [/^\d{10}$/, "Please enter a valid 10-digit phone number"],
    },
    avatar: {
        public_id:String,
        url:String,
    },
    passwordChangedAt:Date,
    passwordResetToken:String,
    passwordResetExpires:Date,
},
{timestamps:true}

)

//hash password
//pre("save")=> runs before data is saved
userSchema.pre("save", async function (next) {
    if (!this.isModified("password")) return;
    this.password = await bcrypt.hash(this.password, 10);
    this.passwordConfirm = undefined;

})

//compare password
userSchema.methods.comparePassword = async function (candidatePassword, userPassword) {
    return await bcrypt.compare(candidatePassword, userPassword);
};

//checks whether the users pass was changes after getting jwt token
//if yes the old takone is valid and user must log in again


userSchema.methods.changePasswordAfter = function (JWTTimestamp) {
    if (this.passwordChangedAt) {
        const changedTimestamp = parseInt(this.passwordChangedAt.getTime() / 1000, 10);
        return JWTTimestamp > changedTimestamp;
    }
    return false;
}


//cutom method to genertae jwt token
userSchema.methods.getJWTToken = function () {
    return jwt.sign({ id: this._id }, process.env.JWT_SECRET, 
{ expiresIn: process.env.JWT_EXPIRE, });
};

module.exports = mongoose.model("User", userSchema);