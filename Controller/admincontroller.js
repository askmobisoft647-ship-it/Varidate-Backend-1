import ProfileModel from "../Model/profilesubmission.js";
import User from "../Model/usermodel.js";

// Get all profiles with full details (admin view)
export const getAllProfilesAdmin = async (req, res) => {
  try {
    let profiles = await ProfileModel.find({}).lean();

    profiles = profiles.map(profile => {
      let totalScore = 0;
      
      // Calculate main fields score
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

    profiles.sort((a, b) => b.totalBadgeScore - a.totalBadgeScore);

    res.status(200).json({
      success: true,
      count: profiles.length,
      profiles
    });

  } catch (error) {
    console.error("Error fetching all profiles:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch profiles",
      error: error.message
    });
  }
};

// Get single profile with all details (admin view)
export const getProfileDetailAdmin = async (req, res) => {
  try {
    const profile = await ProfileModel.findById(req.params.id).lean();

    if (!profile) {
      return res.status(404).json({
        success: false,
        message: 'Profile not found'
      });
    }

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

    res.status(200).json({
      success: true,
      profile: {
        ...profile,
        totalBadgeScore: totalScore
      }
    });

  } catch (error) {
    console.error("Error fetching profile details:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch profile details",
      error: error.message
    });
  }
};

export const updateProfileAccess = async (req, res) => {
  try {
    const { id } = req.params;
    const { hasAccess } = req.body;

    if (typeof hasAccess !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'Invalid hasAccess value - must be boolean'
      });
    }

    const updatedProfile = await ProfileModel.findByIdAndUpdate(
      id,
      { hasAccess },
      { new: true, runValidators: true }
    ).lean();

    if (!updatedProfile) {
      return res.status(404).json({
        success: false,
        message: 'Profile not found'
      });
    }

    return res.status(200).json({
      success: true,
      profile: updatedProfile
    });

  } catch (error) {
    console.error("Error updating profile access:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update profile access",
      error: error.message
    });
  }
};

export const getAllUsersAdmin = async (req, res) => {
  try {
    const users = await User.find({ role: 'user' }).select('-password');

    if (!users || users.length === 0) {
      return res.status(404).json({ message: 'No users found' });
    }

    res.status(200).json(users);

  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

export const getUserDetailsAdmin = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: "Unauthorized access" });
    }

    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: "User not found" });

    res.json({ user });

  } catch (error) {
    console.error("Admin get user error:", error);
    res.status(500).json({ message: "Failed to fetch user" });
  }
};

export const updateUserAccess = async (req, res) => {
  try {
    const { id } = req.params;
    const { hasAccess } = req.body;

    if (typeof hasAccess !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: "hasAccess must be a boolean value"
      });
    }

    // Prepare update object
    const updateData = { hasAccess };

    // If access is being revoked, bump tokenVersion to invalidate all tokens
    if (hasAccess === false) {
      const userData = await User.findById(id).select('tokenVersion');
      if (!userData) {
        return res.status(404).json({
          success: false,
          message: "User not found"
        });
      }
      updateData.tokenVersion = (userData.tokenVersion || 0) + 1;
    }

    const user = await User.findByIdAndUpdate(
      id,
      updateData,
      { new: true, runValidators: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }

    res.status(200).json({
      success: true,
      message: `Access ${user.hasAccess ? "granted" : "revoked"}`,
      user
    });

  } catch (error) {
    console.error("Admin update error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update access",
      error: error.message
    });
  }
};
