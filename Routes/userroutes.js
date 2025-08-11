import express from 'express';
import multiparty from 'multiparty';
import {
  signupcontroller,
  logincontroller,
  verifyCodeController,
  resendVerificationCode,
  forgotPasswordController,
  resetPasswordController,
  verifyToken,

} from '../Controller/usercontroller.js';
import { 
  createProfile, 
  getallprofiledata, 
  getProfileById, 
  getProfileByUserId, 
  getProfilePicture, 
  getPublicProfiles, 
  updateAllBadgeScores,
  updateProfile
} from '../Controller/personalprofilecontroller.js';
import { generateCodeFromPrompt } from '../Controller/deepcontroler.js';
import ProfileModel from '../Model/profilesubmission.js';
import {  getAllUsersAdmin,  getUserDetailsAdmin,  updateProfileAccess, updateUserAccess } from '../Controller/admincontroller.js';

const userroutes = express.Router();

// Custom middleware to handle multipart form data
// Enhanced multipart form parser with better debugging
const handleMultipartForm = (req, res, next) => {
  const form = new multiparty.Form();
  
  form.parse(req, function(err, fields, files) {
    if (err) {
      console.error('Multipart parsing error:', err);
      return res.status(400).json({
        success: false,
        message: 'Error parsing form data',
        error: err.message
      });
    }

    console.log('Raw fields received:', Object.keys(fields));
    console.log('Raw files received:', Object.keys(files));

    // Initialize request objects
    req.body = {};
    req.files = {};

    // Process fields
    for (const [key, value] of Object.entries(fields)) {
      const fieldValue = Array.isArray(value) ? value[0] : value;
      
      // Handle nested array fields like education[0][degreeTitle]
      if (key.includes('[') && key.includes(']')) {
        const parts = key.match(/^([^[]+)(?:\[(\d+)\])?(?:\[([^[]+)\])?(?:\[(\d+)\])?/);
        
        if (parts) {
          const [, mainField, index1, subField, index2] = parts;
          
          if (index1 !== undefined && subField && index2 !== undefined) {
            // Handle nested arrays like experience[0][jobFunctions][0]
            if (!req.body[mainField]) req.body[mainField] = [];
            if (!req.body[mainField][parseInt(index1)]) req.body[mainField][parseInt(index1)] = {};
            if (!req.body[mainField][parseInt(index1)][subField]) req.body[mainField][parseInt(index1)][subField] = [];
            req.body[mainField][parseInt(index1)][subField][parseInt(index2)] = fieldValue;
          } else if (index1 !== undefined && subField) {
            // Handle single level arrays like education[0][degreeTitle]
            if (!req.body[mainField]) req.body[mainField] = [];
            if (!req.body[mainField][parseInt(index1)]) req.body[mainField][parseInt(index1)] = {};
            req.body[mainField][parseInt(index1)][subField] = fieldValue;
          } else if (index1 !== undefined) {
            // Handle simple arrays like shiftPreferences[0]
            if (!req.body[mainField]) req.body[mainField] = [];
            req.body[mainField][parseInt(index1)] = fieldValue;
          }
        }
      } else {
        // Handle regular fields
        req.body[key] = fieldValue;
      }
    }

    // Process files
    for (const [key, fileArray] of Object.entries(files)) {
      const file = Array.isArray(fileArray) ? fileArray[0] : fileArray;
      
      if (key.includes('[') && key.includes(']')) {
        const parts = key.match(/^([^[]+)\[(\d+)\]\[([^[]+)\]/);
        if (parts) {
          const [, section, index, field] = parts;
          if (!req.files[section]) req.files[section] = [];
          if (!req.files[section][parseInt(index)]) req.files[section][parseInt(index)] = {};
          req.files[section][parseInt(index)][field] = file;
        }
      } else {
        req.files[key] = file;
      }
    }

    // Clean up arrays - remove undefined elements
    ['education', 'experience'].forEach(section => {
      if (req.body[section] && Array.isArray(req.body[section])) {
        req.body[section] = req.body[section].filter(item => item !== undefined);
        
        // Clean up nested arrays within each item
        req.body[section].forEach(item => {
          if (item && typeof item === 'object') {
            Object.keys(item).forEach(key => {
              if (Array.isArray(item[key])) {
                item[key] = item[key].filter(val => val !== undefined && val !== null && val !== '');
              }
            });
          }
        });
      }
    });

    // Clean up other arrays
    ['shiftPreferences', 'workAuthorization'].forEach(field => {
      if (req.body[field] && Array.isArray(req.body[field])) {
        req.body[field] = req.body[field].filter(item => item !== undefined && item !== null && item !== '');
      }
    });

    console.log('Processed body:', JSON.stringify(req.body, null, 2));
    console.log('Processed files:', Object.keys(req.files));

    next();
  });
};

userroutes.use(express.json());
userroutes.use(express.urlencoded({ extended: true }));

// Auth routes
userroutes.post('/post', signupcontroller);
userroutes.post('/login', logincontroller);
userroutes.post('/verify-code', verifyCodeController);
userroutes.post('/resend-code', resendVerificationCode);
userroutes.post('/forgot-password', forgotPasswordController);
userroutes.post('/reset-password', resetPasswordController);

// Profile routes
userroutes.get('/profile/:userId', getallprofiledata);
userroutes.post('/profile', handleMultipartForm, createProfile); 
userroutes.put('/profile', handleMultipartForm, updateProfile); 
userroutes.get('/profile/user/:userId', getProfileByUserId);
userroutes.get('/profile', getPublicProfiles); // This now filters by company matching
userroutes.get('/user/:userId/picture', getProfilePicture);
userroutes.get('/profiledetail/:id', getProfileById);
userroutes.patch('/update-badge-score/:id', updateAllBadgeScores);

// Company validation route - Check if user can validate a specific profile
userroutes.get('/can-validate/:profileId', async (req, res) => {
  try {
    const { profileId } = req.params;
    const { userId } = req.query;

    if (!userId) {
      return res.status(400).json({ 
        success: false, 
        message: "User ID is required" 
      });
    }

    const [validatorProfile, validateeProfile] = await Promise.all([
      ProfileModel.findOne({ userId }),
      ProfileModel.findById(profileId)
    ]);

    if (!validatorProfile || !validateeProfile) {
      return res.status(404).json({ 
        success: false, 
        message: "Profile not found" 
      });
    }

    const validatorCompanies = validatorProfile.experience?.map(e => 
      e.company?.toLowerCase().trim()
    ).filter(Boolean) || [];
    
    const validateeCompanies = validateeProfile.experience?.map(e => 
      e.company?.toLowerCase().trim()
    ).filter(Boolean) || [];

    const commonCompanies = validatorCompanies.filter(company => 
      validateeCompanies.includes(company)
    );

    res.json({ 
      success: true, 
      canValidate: commonCompanies.length > 0,
      commonCompanies,
      validatorCompanies,
      validateeCompanies,
      message: commonCompanies.length > 0 ? 
        `You can validate this profile. Shared companies: ${commonCompanies.join(', ')}` :
        "You cannot validate this profile as you don't share any work experience companies."
    });
  } catch (error) {
    console.error('Company validation check error:', error);
    res.status(500).json({ 
      success: false, 
      message: "Server error",
      error: error.message 
    });
  }
});

// Get users who share companies with current user
userroutes.get('/shared-companies/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    
    const currentUserProfile = await ProfileModel.findOne({ userId });
    if (!currentUserProfile) {
      return res.status(404).json({
        success: false,
        message: "User profile not found"
      });
    }

    const currentUserCompanies = currentUserProfile.experience?.map(exp => 
      exp.company?.toLowerCase().trim()
    ).filter(Boolean) || [];

    if (currentUserCompanies.length === 0) {
      return res.json({
        success: true,
        sharedUsers: [],
        message: "No work experience companies found in your profile"
      });
    }

    // Find all profiles with matching companies
    const allProfiles = await ProfileModel.find({
      userId: { $ne: userId },
      'experience.company': { 
        $in: currentUserCompanies.map(company => new RegExp(company, 'i'))
      }
    }).lean();

    const sharedUsers = allProfiles.map(profile => {
      const profileCompanies = profile.experience?.map(exp => 
        exp.company?.toLowerCase().trim()
      ).filter(Boolean) || [];

      const commonCompanies = currentUserCompanies.filter(company => 
        profileCompanies.includes(company)
      );

      return {
        profileId: profile._id,
        userId: profile.userId,
        name: profile.name,
        profilePicture: profile.profilePicture,
        commonCompanies,
        totalExperience: profile.experience?.length || 0
      };
    }).filter(user => user.commonCompanies.length > 0);

    res.json({
      success: true,
      sharedUsers,
      totalCount: sharedUsers.length,
      currentUserCompanies
    });

  } catch (error) {
    console.error('Shared companies fetch error:', error);
    res.status(500).json({
      success: false,
      message: "Server error",
      error: error.message
    });
  }
});

userroutes.get('/verify-token', verifyToken);

// Deep search/AI route
userroutes.post('/generate', generateCodeFromPrompt);




// Add these routes
userroutes.get('/admin/users', getAllUsersAdmin);
userroutes.get('/admin/users/:id', getUserDetailsAdmin);
userroutes.patch('/admin/users/:id/access', updateUserAccess);

export default userroutes;