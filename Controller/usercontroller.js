import User from "../Model/usermodel.js";
import bcrypt from 'bcrypt';
import crypto from "crypto";
import jwt from 'jsonwebtoken';

import nodemailer from "nodemailer";
import ProfileModel from "../Model/profilesubmission.js";

export const signupcontroller = async (req, res) => {
  try {
    const { firstname, lastname, email, password } = req.body;

    // Check for existing verified user first
    const existingVerifiedUser = await User.findOne({ 
      email, 
      verified: true 
    });

    if (existingVerifiedUser) {
      return res.status(400).json({ message: "Email already in use." });
    }

    // Generate new verification code
    const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();
    const codeExpiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Check for any existing user (regardless of verification status)
    let user = await User.findOne({ email });

    if (user) {
      // If user exists but isn't verified, update their record
      user.firstname = firstname;
      user.lastname = lastname;
      user.password = await bcrypt.hash(password, 10);
      user.verificationCode = verificationCode;
      user.codeExpiresAt = codeExpiresAt;
      user.verified = false;
       user.role = user.role || "user";
      user.hasAccess = user.hasAccess !== false;
      await user.save();
    } else {
      // Create new user if doesn't exist
      user = await User.create({
        firstname,
        lastname,
        email,
        password: await bcrypt.hash(password, 10),
        verificationCode,
        codeExpiresAt,
         role: "user",
        hasAccess: true,
        verified: false
      });
    }

    // Send verification email
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: "askmobisoft55@gmail.com",
        pass: "bitw mduw ylst tdgh"
      }
    });

    const mailOptions = {
      from: "askmobisoft55@gmail.com",
      to: email,
      subject: "Verify Your Email",
      html: `
        <h3>Hello ${firstname},</h3>
        <p>Your verification code is:</p>
        <h2>${verificationCode}</h2>
        <p>This code is valid for 10 minutes.</p>
      `
    };

    await transporter.sendMail(mailOptions);

  return res.status(200).json({ 
  message: "Verification code sent to email.",
  email: user.email,
  id: user._id,
       role: user.role,          // "user" (default)
        hasAccess: user.hasAccess  
});


  } catch (err) {
    console.error("Signup Error:", err);
    return res.status(500).json({ 
      message: "Something went wrong",
      error: err.message // Include error message for debugging
    });
  }
};


export const verifyCodeController = async (req, res) => {
  try {
    const { email, code } = req.body;
    
    // Check if user exists in pending state
    const user = await User.findOne({ 
      email,
      verified: false,
      verificationCode: code,
      codeExpiresAt: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({ message: "Invalid or expired verification code." });
    }

    // Mark as verified and clear verification fields
    user.verified = true;
    user.verificationCode = undefined;
    user.codeExpiresAt = undefined;
    await user.save();

    return res.status(200).json({ message: "Email verified successfully!" });

  } catch (err) {
    console.error("Verification error:", err);
    return res.status(500).json({ message: "Verification failed." });
  }
};

export const resendVerificationCode = async (req, res) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email });

    if (!user || user.verified) {
      return res.status(400).json({ message: "Account already verified or doesn't exist." });
    }

    const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();
    const codeExpiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 min

    user.verificationCode = verificationCode;
    user.codeExpiresAt = codeExpiresAt;
    await user.save();

    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: "askmobisoft55@gmail.com",
        pass: "bitw mduw ylst tdgh"
      }
    });

    const mailOptions = {
      from: "askmobisoft55@gmail.com",
      to: email,
      subject: "Resend: Verify Your Email",
      html: `
        <h3>Hello ${user.firstname},</h3>
        <p>Your new verification code is:</p>
        <h2>${verificationCode}</h2>
        <p>This code is valid for 10 minutes.</p>
      `
    };

    await transporter.sendMail(mailOptions);
    return res.status(200).json({ message: "New verification code sent." });

  } catch (err) {
    console.error("Resend code error:", err);
    return res.status(500).json({ message: "Failed to resend verification code." });
  }
};



// usercontroller.js - Updated login controller
const JWT_SECRET = 'your-secret-key-123'; // Use a strong secret in production

export const logincontroller = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ 
      email, 
      verified: true
    });
    
    if (!user) {
      return res.status(401).json({ 
        success: false,
        message: "Account not found or not verified" 
      });
    }

    if (user.hasAccess === false) {
      return res.status(403).json({
        success: false,
        message: "Account blocked by please contact support",
        blocked: true
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ 
        success: false,
        message: "Invalid credentials" 
      });
    }

    // Get user's profile data for validation matching
    const profile = await ProfileModel.findOne({ userId: user._id });

    const token = jwt.sign(
      { 
        userId: user._id,
        email: user.email,
        role: user.role,
        tokenVersion: user.tokenVersion || 0
      },
      JWT_SECRET,
      { expiresIn: '30d' }
    );

    res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      user: {
        id: user._id,
        email: user.email,
        firstname: user.firstname,
        lastname: user.lastname,
        role: user.role,
        hasAccess: user.hasAccess,
        verified: user.verified,
        // Include profile data for validation matching
        profileData: profile ? {
          education: profile.education?.map(edu => ({
            degreeTitle: edu.degreeTitle,
            institute: edu.institute
          })) || [],
          experience: profile.experience?.map(exp => ({
            company: exp.company,
            industry: exp.industry,
            jobTitle: exp.jobTitle
          })) || []
        } : null
      }
    });

  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ 
      success: false,
      message: "Login failed" 
    });
  }
};
export const verifyToken = async (req, res) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) {
      return res.status(401).json({ valid: false, message: "No token provided" });
    }

    // Verify token first
    const decoded = jwt.verify(token, JWT_SECRET);
    
    // Then check user in database - always fresh check
    const user = await User.findById(decoded.userId).select('-password');

    if (!user) {
      return res.status(401).json({ valid: false, message: "User not found" });
    }

    // Critical: Check access status from fresh DB query
    if (user.hasAccess === false) {
      // Invalidate all existing tokens for this user
      await User.findByIdAndUpdate(decoded.userId, {
        tokenVersion: (user.tokenVersion || 0) + 1
      });
      
      return res.status(403).json({ 
        valid: false, 
        message: "Account blocked",
        blocked: true
      });
    }

    // Additional check for token version
    if (decoded.tokenVersion !== (user.tokenVersion || 0)) {
      return res.status(401).json({ 
        valid: false, 
        message: "Session expired" 
      });
    }

    res.json({ 
      valid: true,
      user: {
        id: user._id,
        email: user.email,
        firstname: user.firstname,
        lastname: user.lastname,
        role: user.role,
        hasAccess: user.hasAccess
      }
    });
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ 
        valid: false, 
        message: "Token expired" 
      });
    }
    res.status(401).json({ 
      valid: false,
      message: "Authentication failed"
    });
  }
};
export const forgotPasswordController = async (req, res) => {
  try {
    const { email } = req.body;

    const user = await User.findOne({ email, verified: true });

    if (!user) {
      return res.status(404).json({ message: "Account not found or not verified." });
    }

    const resetCode = Math.floor(100000 + Math.random() * 900000).toString();
    const resetCodeExpiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 min

    user.resetCode = resetCode;
    user.resetCodeExpiresAt = resetCodeExpiresAt;
    await user.save();

    // Send email
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: "askmobisoft55@gmail.com",
        pass: "bitw mduw ylst tdgh"
      }
    });

    const mailOptions = {
      from: "askmobisoft55@gmail.com",
      to: email,
      subject: "Reset Your Password",
      html: `
        <h3>Hello ${user.firstname},</h3>
        <p>Your password reset code is:</p>
        <h2>${resetCode}</h2>
        <p>This code is valid for 10 minutes.</p>
      `
    };

    await transporter.sendMail(mailOptions);

    return res.status(200).json({ message: "Reset code sent to email." });

  } catch (error) {
    console.error("Forgot Password Error:", error);
    return res.status(500).json({ message: "Failed to send reset code." });
  }
};

export const resetPasswordController = async (req, res) => {
  try {
    const { email, code, newPassword } = req.body;

    const user = await User.findOne({
      email,
      resetCode: code,
      resetCodeExpiresAt: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({ message: "Invalid or expired reset code." });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    user.resetCode = undefined;
    user.resetCodeExpiresAt = undefined;
    await user.save();

    return res.status(200).json({ message: "Password reset successfully." });

  } catch (error) {
    console.error("Reset Password Error:", error);
    return res.status(500).json({ message: "Failed to reset password." });
  }
};


// Get all users (admin only)






