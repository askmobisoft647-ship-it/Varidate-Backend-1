import uploadToCloudinary from "../Middleware/Cloudinaryuploader.js";
import mongoose from 'mongoose';
import ProfileModel from "../Model/profilesubmission.js";
import _ from "lodash";
import fs from 'fs';
import path from 'path';

export const createProfile = async (req, res) => {
  try {
    console.log('Received files:', req.files);
    console.log('Received body:', req.body);

    // Validate required fields
    const requiredFields = [
      'userId', 'name', 'mobile', 'email', 'cnic', 'fatherName',
      'city', 'country', 'gender', 'dob', 'nationality',
      'residentStatus', 'maritalStatus'
    ];

    const missingFields = requiredFields.filter(field => !req.body[field]);
    if (missingFields.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Missing required fields: ${missingFields.join(', ')}`
      });
    }

    // Process main files
    const [profilePicture, resume] = await Promise.all([
      req.files?.profilePicture
        ? await uploadToCloudinary(req.files.profilePicture.path, 'profile_images')
        : null,
      req.files?.resume
        ? await uploadToCloudinary(req.files.resume.path, 'resumes')
        : null
    ]);

    if (!profilePicture || !resume) {
      return res.status(400).json({
        success: false,
        message: 'Profile picture and resume are required'
      });
    }

    // Process shiftPreferences array
    let shiftPreferences = [];
    if (req.body['shiftPreferences[0]']) {
      shiftPreferences = Object.keys(req.body)
        .filter(key => key.startsWith('shiftPreferences['))
        .sort((a, b) => {
          const indexA = parseInt(a.match(/\[(\d+)\]/)[1]);
          const indexB = parseInt(b.match(/\[(\d+)\]/)[1]);
          return indexA - indexB;
        })
        .map(key => req.body[key]);
    } else if (req.body.shiftPreferences && Array.isArray(req.body.shiftPreferences)) {
      shiftPreferences = req.body.shiftPreferences;
    }

    // Process workAuthorization array
    let workAuthorization = [];
    if (req.body['workAuthorization[0]']) {
      workAuthorization = Object.keys(req.body)
        .filter(key => key.startsWith('workAuthorization['))
        .sort((a, b) => {
          const indexA = parseInt(a.match(/\[(\d+)\]/)[1]);
          const indexB = parseInt(b.match(/\[(\d+)\]/)[1]);
          return indexA - indexB;
        })
        .map(key => req.body[key]);
    } else if (req.body.workAuthorization && Array.isArray(req.body.workAuthorization)) {
      workAuthorization = req.body.workAuthorization;
    }

    // Process education array
    const education = [];
    if (!req.body.education || (Array.isArray(req.body.education) && req.body.education.length === 0)) {
      return res.status(400).json({
        success: false,
        message: 'At least one education entry is required'
      });
    }

    const educationArray = Array.isArray(req.body.education) 
      ? req.body.education 
      : [req.body.education];

    for (const [index, edu] of educationArray.entries()) {
      if (!edu) continue;
      
      if (!edu.degreeTitle || !edu.institute || !edu.startDate) {
        return res.status(400).json({
          success: false,
          message: `Education entry ${index + 1} is missing required fields`
        });
      }

      const degreeFile = req.files?.education?.[index]?.degreeFile
        ? await uploadToCloudinary(
            req.files.education[index].degreeFile.path,
            'education_files'
          )
        : null;

      if (!degreeFile) {
        return res.status(400).json({
          success: false,
          message: `Degree file is required for education entry ${index + 1}`
        });
      }

      education.push({
        degreeTitle: edu.degreeTitle,
        degreeTitleVisibility: edu.degreeTitleVisibility,
        institute: edu.institute,
        instituteVisibility: edu.instituteVisibility, 
        website: edu.website || '',
        websiteVisibility: edu.websiteVisibility, 
        startDate: new Date(edu.startDate),
        startDateVisibility: edu.startDateVisibility,
        endDate: edu.endDate ? new Date(edu.endDate) : null,
        endDateVisibility: edu.endDateVisibility, 
        degreeFile,
        degreeFileVisibility: edu.degreeFileVisibility, 
        verificationLevel: "Silver",
        degreeTitleBadge: "Black",
        degreeTitleBadgeScore: 0,
        instituteBadge: "Black",
        instituteBadgeScore: 0,
        startDateBadge: "Black",
        startDateBadgeScore: 0,
        endDateBadge: "Black",
        endDateBadgeScore: 0,
        degreeFileBadge: "Black",
        degreeFileBadgeScore: 0,
        websiteBadge: "Black",
        websiteBadgeScore: 0,
        isSubmitted: true,
        degreeTitleLocked: true,
        instituteLocked: true,
        startDateLocked: true
      });
    }

    // Process experience array
    const experience = [];
    if (!req.body.experience || (Array.isArray(req.body.experience) && req.body.experience.length === 0)) {
      return res.status(400).json({
        success: false,
        message: 'At least one experience entry is required'
      });
    }

    const experienceArray = Array.isArray(req.body.experience) 
      ? req.body.experience 
      : [req.body.experience];

    for (const [index, exp] of experienceArray.entries()) {
      if (!exp) continue;
      
      if (!exp.jobTitle || !exp.company || !exp.industry || !exp.startDate) {
        return res.status(400).json({
          success: false,
          message: `Experience entry ${index + 1} is missing required fields`
        });
      }

      const experienceFile = req.files?.experience?.[index]?.experienceFile
        ? await uploadToCloudinary(
            req.files.experience[index].experienceFile.path,
            'experience_files'
          )
        : null;

      if (!experienceFile) {
        return res.status(400).json({
          success: false,
          message: `Experience file is required for experience entry ${index + 1}`
        });
      }

      // Handle jobFunctions array
      let jobFunctions = [];
      if (exp['jobFunctions[0]']) {
        jobFunctions = Object.keys(exp)
          .filter(key => key.startsWith('jobFunctions['))
          .sort((a, b) => {
            const indexA = parseInt(a.match(/\[(\d+)\]/)[1]);
            const indexB = parseInt(b.match(/\[(\d+)\]/)[1]);
            return indexA - indexB;
          })
          .map(key => exp[key]);
      } else if (exp.jobFunctions && Array.isArray(exp.jobFunctions)) {
        jobFunctions = exp.jobFunctions;
      }

      experience.push({
        jobTitle: exp.jobTitle,
        jobTitleVisibility: exp.jobTitleVisibility,
        company: exp.company,
        companyVisibility: exp.companyVisibility,
        website: exp.website || '',
        websiteVisibility: exp.websiteVisibility,
        startDate: new Date(exp.startDate),
        startDateVisibility: exp.startDateVisibility,
        endDate: exp.endDate ? new Date(exp.endDate) : null,
        endDateVisibility: exp.endDateVisibility,
        jobFunctions,
        jobFunctionsVisibility: exp.jobFunctionsVisibility,
        industry: exp.industry,
        industryVisibility: exp.industryVisibility,
        experienceFile,
        experienceFileVisibility: exp.experienceFileVisibility,
        verificationLevel: "Silver",
        jobTitleBadge: "Black",
        jobTitleBadgeScore: 0,
        companyBadge: "Black",
        companyBadgeScore: 0,
        startDateBadge: "Black",
        startDateBadgeScore: 0,
        endDateBadge: "Black",
        endDateBadgeScore: 0,
        jobFunctionsBadge: "Black",
        jobFunctionsBadgeScore: 0,
        industryBadge: "Black",
        industryBadgeScore: 0,
        websiteBadge: "Black",
        websiteBadgeScore: 0,
        experienceFileBadge: "Black",
        experienceFileBadgeScore: 0,
        isSubmitted: true,
        jobTitleLocked: true,
        companyLocked: true,
        startDateLocked: true
      });
    }

    // Prepare complete profile data with all fields and their visibility
    const profileData = {
      userId: req.body.userId,
      name: req.body.name,
      nameVisibility: req.body.nameVisibility,
      nameBadge: "Black",
      nameBadgeScore: 0,
      fatherName: req.body.fatherName,
      fatherNameVisibility: req.body.fatherNameVisibility,
      fatherNameBadge: "Black",
      fatherNameBadgeScore: 0,
      gender: req.body.gender,
      genderVisibility: req.body.genderVisibility,
      genderBadge: "Black",
      genderBadgeScore: 0,
      dob: new Date(req.body.dob),
      dobVisibility: req.body.dobVisibility,
      dobBadge: "Black",
      dobBadgeScore: 0,
      cnic: req.body.cnic,
      cnicVisibility: 'Private', // CNIC is always private
      cnicBadge: "Black",
      cnicBadgeScore: 0,
      profilePicture,
      profilePictureVisibility: req.body.profilePictureVisibility,
      profilePictureBadge: "Black",
      profilePictureBadgeScore: 0,
      mobile: req.body.mobile,
      mobileVisibility: req.body.mobileVisibility,
      mobileBadge: "Black",
      mobileBadgeScore: 0,
      email: req.body.email,
      emailVisibility: req.body.emailVisibility,
      emailBadge: "Black",
      emailBadgeScore: 0,
      address: req.body.address || '',
      addressVisibility: req.body.addressVisibility,
      addressBadge: "Black",
      addressBadgeScore: 0,
      city: req.body.city,
      cityVisibility: req.body.cityVisibility,
      cityBadge: "Black",
      cityBadgeScore: 0,
      country: req.body.country,
      countryVisibility: req.body.countryVisibility,
      countryBadge: "Black",
      countryBadgeScore: 0,
      nationality: req.body.nationality,
      nationalityVisibility: req.body.nationalityVisibility,
      nationalityBadge: "Black",
      nationalityBadgeScore: 0,
      residentStatus: req.body.residentStatus,
      residentStatusVisibility: req.body.residentStatusVisibility,
      residentStatusBadge: "Black",
      residentStatusBadgeScore: 0,
      maritalStatus: req.body.maritalStatus,
      maritalStatusVisibility: req.body.maritalStatusVisibility,
      maritalStatusBadge: "Black",
      maritalStatusBadgeScore: 0,
      shiftPreferences,
      shiftPreferencesVisibility: req.body.shiftPreferencesVisibility,
      shiftPreferencesBadge: "Black",
      shiftPreferencesBadgeScore: 0,
      workAuthorization,
      workAuthorizationVisibility: req.body.workAuthorizationVisibility,
      workAuthorizationBadge: "Black",
      workAuthorizationBadgeScore: 0,
      resume,
      resumeVisibility: req.body.resumeVisibility,
      resumeBadge: "Black",
      resumeBadgeScore: 0,
      education,
      experience,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    // Debug: Log the profileData to verify visibility values
    console.log('Profile data visibility check:', {
      nameVisibility: profileData.nameVisibility,
      mobileVisibility: profileData.mobileVisibility,
      emailVisibility: profileData.emailVisibility,
      cityVisibility: profileData.cityVisibility,
      countryVisibility: profileData.countryVisibility,
      profilePictureVisibility: profileData.profilePictureVisibility,
      resumeVisibility: profileData.resumeVisibility
    });

    // Create or update profile
    let profile;
    if (req.body.profileId) {
      profile = await ProfileModel.findByIdAndUpdate(
        req.body.profileId,
        profileData,
        { new: true, runValidators: true }
      );
    } else {
      profile = new ProfileModel(profileData);
      await profile.save();
    }

    res.status(201).json({
      success: true,
      message: "Profile saved successfully",
      data: profile
    });

  } catch (error) {
    console.error("Profile creation error:", error);
    
    // Handle specific error types
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(err => err.message);
      return res.status(400).json({
        success: false,
        message: "Validation error",
        errors: messages
      });
    }

    // Handle Cloudinary errors
    if (error.message.includes('Cloudinary')) {
      return res.status(400).json({
        success: false,
        message: "File upload error",
        error: error.message
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to save profile",
      error: error.message
    });
  }
};

// === getProfileByUserId ===
export const getProfileByUserId = async (req, res) => {
  try {
    const { userId } = req.params;
    const profile = await ProfileModel.findOne({ userId });

    if (!profile) {
      return res.status(404).json({ success: false, message: "Profile not found" });
    }

    const profileData = profile.toObject();

    // Always send lockedFields info for frontend
    profileData.education = profileData.education?.map((edu) => ({
      ...edu,
      lockedFields: ["degreeTitle", "institute", "startDate"],
    }));

    profileData.experience = profileData.experience?.map((exp) => ({
      ...exp,
      lockedFields: ["jobTitle", "company", "startDate"],
    }));

    res.status(200).json({
      success: true,
      data: profileData,
    });
  } catch (error) {
    console.error("Error fetching profile:", error);
    res.status(500).json({ success: false, message: "Failed to fetch profile" });
  }
};

export const updateProfile = async (req, res) => {
  try {
    console.log("Request origin:", req.headers.origin);
    console.log("Received files:", req.files ? Object.keys(req.files) : 'No files');
    console.log("Received body keys:", Object.keys(req.body));
    console.log("Full body:", JSON.stringify(req.body, null, 2));

    const { userId, profileId } = req.body;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "User ID is required"
      });
    }

    // Find existing profile
    const existingProfile = await ProfileModel.findOne({ 
      $or: [
        { _id: profileId },
        { userId: userId }
      ]
    });

    if (!existingProfile) {
      return res.status(404).json({
        success: false,
        message: "Profile not found"
      });
    }

    // Prepare update data
    const updateData = { ...req.body };
    delete updateData.profileId; // Remove profileId from update data

    // Handle file uploads
    const fileFields = ['profilePicture', 'resume'];
    for (const field of fileFields) {
      if (req.files && req.files[field]) {
        try {
          const uploadedUrl = await uploadToCloudinary(req.files[field].path, `${field}_files`);
          updateData[field] = uploadedUrl;
        } catch (uploadError) {
          console.error(`Error uploading ${field}:`, uploadError);
          return res.status(500).json({
            success: false,
            message: `Failed to upload ${field}`
          });
        }
      }
    }

    // Process education array with backend non-editable field logic
    if (req.body.education && Array.isArray(req.body.education)) {
      updateData.education = await Promise.all(
        req.body.education.map(async (edu, index) => {
          const educationData = { ...edu };
          
          // Check if this is an existing education entry that was previously submitted
          const existingEdu = existingProfile.education && existingProfile.education[index];
          const isExistingSubmitted = existingEdu && existingEdu.isSubmitted;
          
          // If this is an existing submitted entry, preserve non-editable fields
          if (isExistingSubmitted) {
            educationData.degreeTitle = existingEdu.degreeTitle;
            educationData.institute = existingEdu.institute;
            educationData.startDate = existingEdu.startDate;
            educationData.isSubmitted = true; // Keep submitted status
          } else {
            // For new entries, use the submitted flag from frontend
            educationData.isSubmitted = edu.isSubmitted || false;
          }
          
          // Handle degree file
          if (req.files && req.files.education && req.files.education[index] && req.files.education[index].degreeFile) {
            try {
              const uploadedUrl = await uploadToCloudinary(
                req.files.education[index].degreeFile.path, 
                'degree_files'
              );
              educationData.degreeFile = uploadedUrl;
            } catch (uploadError) {
              console.error(`Error uploading degree file for education ${index}:`, uploadError);
              throw new Error(`Failed to upload degree file for education ${index}`);
            }
          } else if (edu.degreeFileUrl) {
            // Keep existing file URL
            educationData.degreeFile = edu.degreeFileUrl;
          } else if (existingProfile.education && existingProfile.education[index] && existingProfile.education[index].degreeFile) {
            // Preserve existing file if no new file provided
            educationData.degreeFile = existingProfile.education[index].degreeFile;
          }

          // Clean up URL field
          delete educationData.degreeFileUrl;

          // Ensure all required fields have defaults
          educationData.degreeTitleVisibility = educationData.degreeTitleVisibility || 'Public';
          educationData.instituteVisibility = educationData.instituteVisibility || 'Public';
          educationData.startDateVisibility = educationData.startDateVisibility || 'Public';
          educationData.endDateVisibility = educationData.endDateVisibility || 'Public';
          educationData.websiteVisibility = educationData.websiteVisibility || 'Public';
          educationData.degreeFileVisibility = educationData.degreeFileVisibility || 'Public';
          educationData.verificationLevel = educationData.verificationLevel || 'Silver';

          return educationData;
        })
      );
    }

    // Process experience array with backend non-editable field logic
    if (req.body.experience && Array.isArray(req.body.experience)) {
      updateData.experience = await Promise.all(
        req.body.experience.map(async (exp, index) => {
          const experienceData = { ...exp };
          
          // Check if this is an existing experience entry that was previously submitted
          const existingExp = existingProfile.experience && existingProfile.experience[index];
          const isExistingSubmitted = existingExp && existingExp.isSubmitted;
          
          // If this is an existing submitted entry, preserve non-editable fields
          if (isExistingSubmitted) {
            experienceData.jobTitle = existingExp.jobTitle;
            experienceData.company = existingExp.company;
            experienceData.startDate = existingExp.startDate;
            experienceData.isSubmitted = true; // Keep submitted status
          } else {
            // For new entries, use the submitted flag from frontend
            experienceData.isSubmitted = exp.isSubmitted || false;
          }
          
          // Ensure jobFunctions is an array
          if (!Array.isArray(experienceData.jobFunctions)) {
            experienceData.jobFunctions = [];
          }

          // Handle experience file
          if (req.files && req.files.experience && req.files.experience[index] && req.files.experience[index].experienceFile) {
            try {
              const uploadedUrl = await uploadToCloudinary(
                req.files.experience[index].experienceFile.path, 
                'experience_files'
              );
              experienceData.experienceFile = uploadedUrl;
            } catch (uploadError) {
              console.error(`Error uploading experience file for experience ${index}:`, uploadError);
              throw new Error(`Failed to upload experience file for experience ${index}`);
            }
          } else if (exp.experienceFileUrl) {
            // Keep existing file URL
            experienceData.experienceFile = exp.experienceFileUrl;
          } else if (existingProfile.experience && existingProfile.experience[index] && existingProfile.experience[index].experienceFile) {
            // Preserve existing file if no new file provided
            experienceData.experienceFile = existingProfile.experience[index].experienceFile;
          }

          // Clean up URL field
          delete experienceData.experienceFileUrl;

          // Ensure all required fields have defaults
          experienceData.jobTitleVisibility = experienceData.jobTitleVisibility || 'Public';
          experienceData.companyVisibility = experienceData.companyVisibility || 'Public';
          experienceData.startDateVisibility = experienceData.startDateVisibility || 'Public';
          experienceData.endDateVisibility = experienceData.endDateVisibility || 'Public';
          experienceData.websiteVisibility = experienceData.websiteVisibility || 'Public';
          experienceData.experienceFileVisibility = experienceData.experienceFileVisibility || 'Public';
          experienceData.jobFunctionsVisibility = experienceData.jobFunctionsVisibility || 'Public';
          experienceData.industryVisibility = experienceData.industryVisibility || 'Public';
          experienceData.verificationLevel = experienceData.verificationLevel || 'Silver';

          return experienceData;
        })
      );
    }

    // Convert string arrays back to arrays for shift preferences and work authorization
    if (typeof updateData.shiftPreferences === 'string') {
      updateData.shiftPreferences = [updateData.shiftPreferences];
    }
    if (typeof updateData.workAuthorization === 'string') {
      updateData.workAuthorization = [updateData.workAuthorization];
    }

    // Handle array fields that come as indexed keys
    const processArrayFields = (data, fieldName) => {
      const arrayItems = [];
      Object.keys(data).forEach(key => {
        const match = key.match(new RegExp(`${fieldName}\\[(\\d+)\\]`));
        if (match) {
          const index = parseInt(match[1]);
          arrayItems[index] = data[key];
          delete data[key];
        }
      });
      if (arrayItems.length > 0) {
        data[fieldName] = arrayItems.filter(item => item !== undefined);
      }
    };

    processArrayFields(updateData, 'shiftPreferences');
    processArrayFields(updateData, 'workAuthorization');

    // Update the profile
    console.log('About to update profile with data:', JSON.stringify({
      education: updateData.education?.length || 0,
      experience: updateData.experience?.length || 0,
      hasFiles: Object.keys(updateData).filter(key => key.includes('File') || key === 'profilePicture' || key === 'resume')
    }, null, 2));

    const updatedProfile = await ProfileModel.findByIdAndUpdate(
      existingProfile._id,
      updateData,
      { 
        new: true, 
        runValidators: true,
        context: 'query'
      }
    );

    if (!updatedProfile) {
      return res.status(404).json({
        success: false,
        message: "Failed to update profile"
      });
    }

    res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      data: updatedProfile
    });

  } catch (error) {
    console.error("Profile update error:", error);
    console.error("Error stack:", error.stack);
    
    // Log validation errors specifically
    if (error.name === 'ValidationError') {
      console.error("Validation errors:", error.errors);
    }
    
    // Clean up uploaded files on error
    if (req.files) {
      const cleanupFiles = (filesObj) => {
        if (Array.isArray(filesObj)) {
          filesObj.forEach(fileArray => {
            if (Array.isArray(fileArray)) {
              fileArray.forEach(file => {
                if (file && file.path && fs.existsSync(file.path)) {
                  fs.unlinkSync(file.path);
                }
              });
            } else if (fileArray && typeof fileArray === 'object') {
              Object.values(fileArray).forEach(file => {
                if (file && file.path && fs.existsSync(file.path)) {
                  fs.unlinkSync(file.path);
                }
              });
            }
          });
        } else if (filesObj && filesObj.path && fs.existsSync(filesObj.path)) {
          fs.unlinkSync(filesObj.path);
        }
      };

      Object.values(req.files).forEach(cleanupFiles);
    }

    res.status(400).json({
      success: false,
      message: error.message || "Failed to update profile",
      error: process.env.NODE_ENV === 'development' ? error.stack : undefined,
      validationErrors: error.name === 'ValidationError' ? error.errors : undefined
    });
  }
};

export const getPublicProfiles = async (req, res) => {
  try {
    const loggedInUserId = req.query.loggedInUserId;
    
    console.log(`Received userId for exclusion: ${loggedInUserId}`);
    
    const filter = {};
    if (loggedInUserId && mongoose.Types.ObjectId.isValid(loggedInUserId)) {
      filter.userId = { $ne: new mongoose.Types.ObjectId(loggedInUserId) };
    }
   
    // Get all profiles except the logged-in user
    let profiles = await ProfileModel.find(filter)
      .lean();

    // Calculate total badge score for each profile
    profiles = profiles.map(profile => {
      // Calculate main fields score
      let totalScore = 0;
      const scoreFields = [
        'nameBadgeScore', 'fatherNameBadgeScore', 'genderBadgeScore',
        'dobBadgeScore', 'mobileBadgeScore', 'emailBadgeScore',
        'cityBadgeScore', 'countryBadgeScore', 'resumeBadgeScore',
        'profilePictureBadgeScore'
      ];
      
      scoreFields.forEach(field => {
        totalScore += profile[field] || 0;
      });

      // Calculate education scores
      profile.education?.forEach(edu => {
        const eduScoreFields = [
          'degreeTitleBadgeScore', 'instituteBadgeScore',
          'startDateBadgeScore', 'endDateBadgeScore',
          'degreeFileBadgeScore', 'websiteBadgeScore'
        ];
        
        eduScoreFields.forEach(field => {
          totalScore += edu[field] || 0;
        });
      });

      // Calculate experience scores
      profile.experience?.forEach(exp => {
        const expScoreFields = [
          'jobTitleBadgeScore', 'companyBadgeScore',
          'startDateBadgeScore', 'endDateBadgeScore',
          'experienceFileBadgeScore', 'websiteBadgeScore',
          'jobFunctionsBadgeScore', 'industryBadgeScore'
        ];
        
        expScoreFields.forEach(field => {
          totalScore += exp[field] || 0;
        });
      });

      return {
        ...profile,
        totalBadgeScore: totalScore
      };
    });

    // Sort profiles by total badge score (descending)
    profiles.sort((a, b) => b.totalBadgeScore - a.totalBadgeScore);

    // Get current user's companies if logged in
    let userCompanies = [];
    if (loggedInUserId) {
      const userProfile = await ProfileModel.findOne({ userId: loggedInUserId });
      userCompanies = userProfile?.experience?.map(exp => exp.company.toLowerCase()) || [];
    }

    // Add canValidate flag to each profile
    const profilesWithValidationInfo = profiles.map(profile => {
      const profileCompanies = profile.experience?.map(exp => exp.company.toLowerCase()) || [];
      const commonCompanies = userCompanies.filter(company => 
        profileCompanies.includes(company)
      );
      
      return {
        ...profile,
        canValidate: commonCompanies.length > 0
      };
    });

    console.log(`Filtering out profile for userId: ${loggedInUserId}`);
    console.log(`Found ${profiles.length} public profiles after filtering`);

    res.status(200).json({
      success: true,
      profiles: profilesWithValidationInfo
    });

  } catch (error) {
    console.error("Error fetching public profiles:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch public profiles",
      error: error.message
    });
  }
};

export const getProfileById = async (req, res) => {
  try {
    const profile = await ProfileModel.findById(req.params.id);

    if (!profile) {
      return res.status(404).json({ success: false, message: "Profile not found" });
    }

    res.status(200).json({
      success: true,
      profile, // 🔥 send full profile object
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

export const getProfilePicture = async (req, res) => {
  try {
    const { userId } = req.params;
    
    const profile = await ProfileModel.findOne({ userId }).select('profilePicture profilePictureVisibility');
    
    if (!profile) {
      return res.status(404).json({
        success: false,
        message: 'Profile not found'
      });
    }

    // Check visibility
    if (profile.profilePictureVisibility === 'Hide') {
      return res.status(403).json({
        success: false,
        message: 'Profile picture is hidden'
      });
    }

    res.status(200).json({
      success: true,
      url: profile.profilePicture,
      visibility: profile.profilePictureVisibility
    });
  } catch (error) {
    console.error("Error fetching profile picture:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch profile picture",
      error: error.message
    });
  }
};

const BADGE_THRESHOLDS = [
  { name: "Platinum", threshold: 20 },
  { name: "Gold", threshold: 10 },
  { name: "Silver", threshold: 5 },
  { name: "Black", threshold: 0 }
];

const getBadgeFromScore = (score) => {
  const numericScore = Number(score);
  for (const badge of BADGE_THRESHOLDS) {
    if (numericScore >= badge.threshold) {
      return badge.name;
    }
  }
  return "Black";
};

const checkExistingVote = (profile, fieldPath, voterId) => {
  if (!fieldPath.includes('-')) {
    const baseField = fieldPath.replace('BadgeScore', '');
    const votedBy = profile[`${baseField}VotedBy`];
    return votedBy && votedBy.map(String).includes(voterId);
  }

  const [type, field, index] = fieldPath.split('-');
  const arrayField = type === 'edu' ? 'education' : 'experience';
  
  if (!profile[arrayField]?.[index]) return false;
  
  const votedBy = profile[arrayField][index][`${field}VotedBy`];
  return votedBy && votedBy.map(String).includes(voterId);
};

const hasMatchingCompanies = async (validatorId, validateeId) => {
  try {
    const [validatorProfile, validateeProfile] = await Promise.all([
      ProfileModel.findOne({ userId: validatorId }),
      ProfileModel.findOne({ userId: validateeId })
    ]);
    
    if (!validatorProfile || !validateeProfile) return false;
    
    const validatorCompanies = validatorProfile.experience?.map(exp => 
      exp.company?.toLowerCase().trim()
    ).filter(Boolean) || [];
    
    const validateeCompanies = validateeProfile.experience?.map(exp => 
      exp.company?.toLowerCase().trim()
    ).filter(Boolean) || [];
    
    return validatorCompanies.some(company => 
      validateeCompanies.includes(company)
    );
  } catch (error) {
    console.error('Company matching error:', error);
    return false;
  }
};

export const updateAllBadgeScores = async (req, res) => {
  try {
    const { id } = req.params;
    const { voterId, ...votes } = req.body;

    // Validation checks
    if (!voterId) {
      return res.status(400).json({ 
        success: false, 
        error: "Voter ID is required to cast votes." 
      });
    }
    if (!mongoose.Types.ObjectId.isValid(voterId)) {
      return res.status(400).json({ 
        success: false, 
        error: "Invalid voter ID format." 
      });
    }
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ 
        success: false, 
        error: "Invalid profile ID format" 
      });
    }

    // Check if profile exists
    const profile = await ProfileModel.findById(id);
    if (!profile) {
      return res.status(404).json({ 
        success: false, 
        error: "Profile not found" 
      });
    }

    // Verify company match
    const hasMatching = await hasMatchingCompanies(voterId, profile.userId);
    if (!hasMatching) {
      return res.status(403).json({ 
        success: false, 
        error: "You can only validate profiles from people who worked at the same company as you." 
      });
    }

    // Prepare updates
    const updates = { 
      $inc: {}, 
      $set: {}, 
      $addToSet: {}, 
      $pull: {} 
    };
    const errors = [];
    const modifiedFields = [];
    const skippedFields = [];

    // Process each vote
    for (const [field, vote] of Object.entries(votes)) {
      if (field === 'voterId') continue;

      if (vote !== "yes" && vote !== "no") {
        errors.push(`Invalid vote value for ${field}. Must be 'yes' or 'no'.`);
        continue;
      }

      let scorePath, badgePath, votedByPath;
      let increment = 0;

      // Check existing vote
      const hasExistingVote = checkExistingVote(profile, field, voterId);
      
      if (hasExistingVote) {
        if (vote === "no") {
          increment = -1;
        } else if (vote === "yes") {
          skippedFields.push(field);
          continue;
        }
      } else {
        increment = vote === "yes" ? 1 : 0;
      }

      // Determine field paths
      if (field.includes('-')) {
        const [type, subField, index] = field.split('-');
        const arrayField = type === 'edu' ? 'education' : 'experience';

        if (!profile[arrayField]?.[index]) {
          errors.push(`Subdocument at index ${index} for ${arrayField} not found for field ${field}.`);
          continue;
        }

        scorePath = `${arrayField}.${index}.${subField}BadgeScore`;
        badgePath = `${arrayField}.${index}.${subField}Badge`;
        votedByPath = `${arrayField}.${index}.${subField}VotedBy`;
      } else {
        const baseField = field.replace('BadgeScore', '');
        scorePath = `${baseField}BadgeScore`;
        badgePath = `${baseField}Badge`;
        votedByPath = `${baseField}VotedBy`;
      }

      // Validate current score
      const currentScore = _.get(profile, scorePath, 0);
      if (typeof currentScore !== 'number') {
        errors.push(`Current score for ${scorePath} is not a valid number.`);
        continue;
      }

      // Calculate new score
      const newScore = currentScore + increment;

      // Prepare updates
      updates.$inc[scorePath] = (updates.$inc[scorePath] || 0) + increment;
      updates.$set[badgePath] = getBadgeFromScore(newScore);
      
      if (vote === "yes") {
        updates.$addToSet[votedByPath] = voterId;
      } else {
        updates.$pull[votedByPath] = voterId;
      }

      modifiedFields.push(field);
    }

    // Check if any valid updates
    if (Object.keys(updates.$inc).length === 0 && 
        Object.keys(updates.$set).length === 0 && 
        Object.keys(updates.$addToSet).length === 0 &&
        Object.keys(updates.$pull).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields to update or all provided fields already voted on by this user.",
        errors
      });
    }

    // Apply updates
    const updatedProfile = await ProfileModel.findByIdAndUpdate(
      id,
      updates,
      { new: true }
    );

    return res.status(200).json({
      success: true,
      message: "Badge scores updated successfully",
      data: updatedProfile,
      modifiedFields,
      skippedFields,
      errors: errors.length > 0 ? errors : undefined
    });

  } catch (err) {
    console.error("Update error:", err);
    return res.status(500).json({
      success: false,
      error: "Internal Server Error",
      details: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
  }
};

export const getallprofiledata = async(req , res)=>{
  try {
    const { userId } = req.params;

    const profile = await ProfileModel.findOne({ userId });

    if (!profile) {
      return res.status(404).json({ message: 'Profile not found' });
    }

    return res.status(200).json(profile); 
  } catch (err) {
    console.error("Error fetching profile:", err);
    res.status(500).json({ message: "Server error" });
  }
}