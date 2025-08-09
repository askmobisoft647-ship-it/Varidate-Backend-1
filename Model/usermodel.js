import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  firstname: { type: String, required: true },
  lastname: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  verified: { type: Boolean, default: false },
  
  verificationCode: { type: String },
  codeExpiresAt: { type: Date },
  resetCode: { type: String },
resetCodeExpiresAt: { type: Date },
 tokenVersion: { type: Number, default: 0 },
hasAccess: { type: Boolean, default: true },

 role: { type: String, default: "user" }, // Auto-set to "user"


});

const User = mongoose.model("User", userSchema);


export default User;
