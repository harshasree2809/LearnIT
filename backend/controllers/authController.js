const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');
const Instructor = require('../models/Instructor');
const Student = require('../models/Student');
const {
  isCloudinaryConfigured,
  uploadImageBuffer,
} = require('../config/cloudinary');

const roleModels = {
  admin: Admin,
  instructor: Instructor,
  student: Student,
};

const DEFAULT_AVATAR = '/avatars/avatar-1.svg';

const generateToken = (userId, role) => {
  return jwt.sign({ id: userId, role }, process.env.JWT_SECRET, {
    expiresIn: '7d',
  });
};

// Check ALL 3 collections so one email can belong to ONLY one role on the platform
const findExistingRoleByEmail = async (email) => {
  const [admin, instructor, student] = await Promise.all([
    Admin.findOne({ email }).select('_id'),
    Instructor.findOne({ email }).select('_id'),
    Student.findOne({ email }).select('_id'),
  ]);
  if (admin) return 'admin';
  if (instructor) return 'instructor';
  if (student) return 'student';
  return null;
};

// Never return passwords in API responses
const formatUser = (user) => {
  const safeUser = user.toObject ? user.toObject() : { ...user };
  delete safeUser.password;
  delete safeUser.__v;
  return {
    id: safeUser._id,
    ...safeUser,
  };
};

// @desc    Register a new Instructor (status starts as "pending", login blocked until Admin approves)
// @route   POST /api/auth/instructor/register
const registerInstructor = async (req, res) => {
  try {
    const {
      name,
      email,
      phone,
      password,
      qualification,
      specialization,
      experience,
      department,
      avatar,
    } = req.body;

    if (
      !name ||
      !email ||
      !password ||
      !qualification ||
      !specialization ||
      !department
    ) {
      return res.status(400).json({
        message: 'Please fill in all required instructor details.',
      });
    }

    if (password.length < 6) {
      return res
        .status(400)
        .json({ message: 'Password must be at least 6 characters.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existingRole = await findExistingRoleByEmail(normalizedEmail);
    if (existingRole) {
      return res.status(409).json({
        message: `This email is already registered as ${
          existingRole === 'instructor' ? 'an instructor' : `a ${existingRole}`
        }. Please use a different email.`,
      });
    }

    // Optional profile photo upload to Cloudinary, otherwise preset avatar
    let profileImage = avatar ? avatar.trim() : DEFAULT_AVATAR;

    if (req.file) {
      if (!isCloudinaryConfigured()) {
        return res.status(400).json({
          message:
            'Cloudinary API Secret is not set yet in backend/.env. Add CLOUDINARY_API_SECRET or choose an avatar.',
        });
      }
      try {
        const uploadResult = await uploadImageBuffer(
          req.file.buffer,
          'learntrack_ai/instructors'
        );
        profileImage = uploadResult.secure_url;
      } catch (uploadErr) {
        console.error('Cloudinary upload error:', uploadErr?.message || uploadErr);
        return res.status(502).json({
          message:
            'Photo upload failed (Cloudinary rejected the upload — check API key upload permissions). You can also choose a preset avatar.',
        });
      }
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const instructor = await Instructor.create({
      name: name.trim(),
      email: normalizedEmail,
      phone: phone ? phone.trim() : '',
      password: hashedPassword,
      qualification: qualification.trim(),
      specialization: specialization.trim(),
      experience: Number(experience) || 0,
      department: department.trim(),
      profileImage,
      status: 'pending', // Blocked from login until Admin approves
    });

    const token = generateToken(instructor._id, 'instructor');

    // Return a token so the instructor can view their "Waiting for Admin Approval" screen.
    // All course/material APIs still require status === "active" on the backend.
    return res.status(201).json({
      message:
        'Registration successful. Your account is waiting for admin approval.',
      token,
      user: formatUser(instructor),
    });
  } catch (error) {
    console.error('Instructor register error:', error.message);
    return res
      .status(500)
      .json({ message: 'Server error during instructor registration.' });
  }
};

// @desc    Register a new Student (status = "active", can login immediately)
// @route   POST /api/auth/student/register
const registerStudent = async (req, res) => {
  try {
    const {
      name,
      email,
      phone,
      password,
      rollNumber,
      college,
      department,
      yearOfStudy,
      section,
    } = req.body;

    if (
      !name ||
      !email ||
      !password ||
      !rollNumber ||
      !department ||
      !yearOfStudy
    ) {
      return res.status(400).json({
        message: 'Please fill in all required student details.',
      });
    }

    if (password.length < 6) {
      return res
        .status(400)
        .json({ message: 'Password must be at least 6 characters.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existingRole = await findExistingRoleByEmail(normalizedEmail);
    if (existingRole) {
      return res.status(409).json({
        message: `This email is already registered as ${
          existingRole === 'instructor' ? 'an instructor' : `a ${existingRole}`
        }. Please use a different email.`,
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const student = await Student.create({
      name: name.trim(),
      email: normalizedEmail,
      phone: phone ? phone.trim() : '',
      password: hashedPassword,
      rollNumber: rollNumber.trim(),
      college: college ? college.trim() : '',
      department: department.trim(),
      yearOfStudy: yearOfStudy.trim(),
      section: section ? section.trim() : '',
      status: 'active',
    });

    const token = generateToken(student._id, 'student');

    return res.status(201).json({
      message: 'Student registration successful.',
      token,
      user: formatUser(student),
    });
  } catch (error) {
    console.error('Student register error:', error.message);
    return res
      .status(500)
      .json({ message: 'Server error during student registration.' });
  }
};

// @desc    Login Admin, Instructor, or Student with strict role & status checks
// @route   POST /api/auth/login
const loginUser = async (req, res) => {
  try {
    const { email, password, role } = req.body;

    if (!email || !password || !role) {
      return res
        .status(400)
        .json({ message: 'Please provide email, password, and role.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedRole = role.trim().toLowerCase();
    const Model = roleModels[normalizedRole];

    if (!Model) {
      return res.status(400).json({ message: 'Invalid role selected.' });
    }

    const user = await Model.findOne({ email: normalizedEmail });

    // Check role mismatch or missing account without exposing sensitive details
    if (!user) {
      return res
        .status(401)
        .json({ message: `Invalid ${normalizedRole} credentials.` });
    }

    const isPasswordMatch = await bcrypt.compare(password, user.password);
    if (!isPasswordMatch) {
      return res
        .status(401)
        .json({ message: `Invalid ${normalizedRole} credentials.` });
    }

    // Only deactivated ("inactive") accounts are blocked from logging in.
    // Pending/rejected instructors can log in to view their approval status screen,
    // while backend course/material APIs strictly require status === "active".
    if (user.status === 'inactive') {
      return res.status(403).json({
        message: 'Your account has been deactivated by admin.',
      });
    }

    const token = generateToken(user._id, normalizedRole);

    return res.status(200).json({
      message: 'Login successful.',
      token,
      user: formatUser(user),
    });
  } catch (error) {
    console.error('Login error:', error.message);
    return res.status(500).json({ message: 'Server error during login.' });
  }
};

// @desc    Get currently logged-in user
// @route   GET /api/auth/me
const getMe = async (req, res) => {
  return res.status(200).json({
    user: formatUser(req.user),
  });
};

// @desc    Update currently logged-in user's profile (and optional password change)
// @route   PUT /api/auth/profile
// @access  Private (Admin, Instructor, Student)
const updateMyProfile = async (req, res) => {
  try {
    const Model = roleModels[req.user.role];
    const user = await Model.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const {
      name,
      phone,
      department,
      qualification,
      experience,
      specialization,
      avatar,
      rollNumber,
      college,
      yearOfStudy,
      section,
      currentPassword,
      newPassword,
    } = req.body;

    if (name !== undefined && name.trim()) user.name = name.trim();

    if (req.user.role === 'instructor') {
      if (phone !== undefined) user.phone = phone.trim();
      if (department !== undefined && department.trim()) {
        user.department = department.trim();
      }
      if (qualification !== undefined && qualification.trim()) {
        user.qualification = qualification.trim();
      }
      if (experience !== undefined) {
        user.experience = Math.max(0, Number(experience) || 0);
      }
      if (specialization !== undefined && specialization.trim()) {
        user.specialization = specialization.trim();
      }

      if (req.file) {
        if (!isCloudinaryConfigured()) {
          return res.status(400).json({
            message:
              'Cloudinary API Secret is not set yet in backend/.env. Add CLOUDINARY_API_SECRET or choose an avatar.',
          });
        }
        try {
          const uploadResult = await uploadImageBuffer(
            req.file.buffer,
            'learntrack_ai/instructors'
          );
          user.profileImage = uploadResult.secure_url;
        } catch (uploadErr) {
          console.error('Cloudinary upload error:', uploadErr?.message || uploadErr);
          return res.status(502).json({
            message:
              'Photo upload failed (Cloudinary rejected the upload — check API key permissions). Please try a preset avatar or fix the Cloudinary key.',
          });
        }
      } else if (avatar !== undefined && avatar.trim()) {
        user.profileImage = avatar.trim();
      }
    }

    if (req.user.role === 'student') {
      if (phone !== undefined) user.phone = phone.trim();
      if (rollNumber !== undefined && rollNumber.trim()) {
        user.rollNumber = rollNumber.trim();
      }
      if (college !== undefined) user.college = college.trim();
      if (department !== undefined && department.trim()) {
        user.department = department.trim();
      }
      if (yearOfStudy !== undefined && yearOfStudy.trim()) {
        user.yearOfStudy = yearOfStudy.trim();
      }
      if (section !== undefined) user.section = section.trim();
    }

    // Optional password change
    if (newPassword) {
      if (!currentPassword) {
        return res
          .status(400)
          .json({ message: 'Please enter your current password to change it.' });
      }
      if (newPassword.length < 6) {
        return res
          .status(400)
          .json({ message: 'New password must be at least 6 characters.' });
      }
      const isMatch = await bcrypt.compare(currentPassword, user.password);
      if (!isMatch) {
        return res
          .status(400)
          .json({ message: 'Current password is incorrect.' });
      }
      user.password = await bcrypt.hash(newPassword, 10);
    }

    await user.save();

    return res.status(200).json({
      message: 'Profile updated successfully!',
      user: formatUser(user),
    });
  } catch (error) {
    console.error('Update profile error:', error.message);
    return res.status(500).json({ message: 'Failed to update profile.' });
  }
};

module.exports = {
  registerInstructor,
  registerStudent,
  loginUser,
  getMe,
  updateMyProfile,
  formatUser,
};
