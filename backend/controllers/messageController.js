const Message = require('../models/Message');
const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const Admin = require('../models/Admin');
const Student = require('../models/Student');
const Instructor = require('../models/Instructor');

// Helper: find any user by ID across Admin, Instructor, and Student collections
const findAnyUserById = async (userId) => {
  const [admin, instructor, student] = await Promise.all([
    Admin.findById(userId).select('_id name'),
    Instructor.findById(userId).select('_id name'),
    Student.findById(userId).select('_id name'),
  ]);
  if (admin) return { user: admin, role: 'admin' };
  if (instructor) return { user: instructor, role: 'instructor' };
  if (student) return { user: student, role: 'student' };
  return null;
};

// @desc    Get sidebar list of chat channels/contacts for Admin, Instructor, or Student
// @route   GET /api/messages/contacts
// @access  Private (Admin, Instructor, or Student)
const getContacts = async (req, res) => {
  try {
    if (req.user.role === 'admin') {
      const [courses, instructors, students] = await Promise.all([
        Course.find().select('title status').sort({ title: 1 }),
        Instructor.find({ status: 'active' })
          .select('name department qualification profileImage')
          .sort({ name: 1 }),
        Student.find({ status: 'active' })
          .select('name rollNumber department')
          .sort({ name: 1 }),
      ]);

      return res.status(200).json({
        courses: courses.map((c) => ({
          id: c._id,
          title: c.title,
          status: c.status,
        })),
        people: [
          ...instructors.map((i) => ({
            id: i._id,
            name: i.name,
            subtitle: `${i.qualification} • ${i.department}`,
            profileImage: i.profileImage,
            role: 'instructor',
          })),
          ...students.map((s) => ({
            id: s._id,
            name: s.name,
            subtitle: `${s.rollNumber} • ${s.department}`,
            role: 'student',
          })),
        ],
      });
    }

    if (req.user.role === 'instructor') {
      const [courses, admins, students] = await Promise.all([
        Course.find({ instructor: req.user._id })
          .select('title status')
          .sort({ title: 1 }),
        Admin.find().select('name email').sort({ name: 1 }),
        Student.find({ status: 'active' })
          .select('name email rollNumber department')
          .sort({ name: 1 }),
      ]);

      return res.status(200).json({
        courses: courses.map((c) => ({
          id: c._id,
          title: c.title,
          status: c.status,
        })),
        people: [
          ...admins.map((a) => ({
            id: a._id,
            name: a.name || 'Admin',
            subtitle: 'Platform Admin',
            role: 'admin',
          })),
          ...students.map((s) => ({
            id: s._id,
            name: s.name,
            subtitle: `${s.rollNumber} • ${s.department}`,
            role: 'student',
          })),
        ],
      });
    }

    // Student view: enrolled courses + active admins + active instructors
    const [enrollments, admins, instructors] = await Promise.all([
      Enrollment.find({ student: req.user._id }).populate(
        'course',
        'title instructor'
      ),
      Admin.find().select('name email').sort({ name: 1 }),
      Instructor.find({ status: 'active' })
        .select('name department qualification profileImage')
        .sort({ name: 1 }),
    ]);

    return res.status(200).json({
      courses: enrollments
        .filter((e) => e.course)
        .map((e) => ({ id: e.course._id, title: e.course.title })),
      people: [
        ...admins.map((a) => ({
          id: a._id,
          name: a.name || 'Admin',
          subtitle: 'Platform Admin',
          role: 'admin',
        })),
        ...instructors.map((i) => ({
          id: i._id,
          name: i.name,
          subtitle: `${i.qualification} • ${i.department}`,
          profileImage: i.profileImage,
          role: 'instructor',
        })),
      ],
    });
  } catch (error) {
    console.error('Get contacts error:', error.message);
    return res.status(500).json({ message: 'Failed to load contacts.' });
  }
};

// @desc    Get messages for a chosen scope ("all", "course", or "direct")
// @route   GET /api/messages?scope=all|course|direct&courseId=...&targetId=...
// @access  Private (Admin, Instructor, or Student)
const getMessages = async (req, res) => {
  try {
    const { scope, courseId, targetId } = req.query;

    if (!['all', 'course', 'direct'].includes(scope)) {
      return res.status(400).json({ message: 'Invalid message scope.' });
    }

    let filter = { scope };

    if (scope === 'all') {
      filter = { scope: 'all' };
    } else if (scope === 'course') {
      if (!courseId) {
        return res.status(400).json({ message: 'courseId is required.' });
      }
      const course = await Course.findById(courseId);
      if (!course) {
        return res.status(404).json({ message: 'Course not found.' });
      }

      if (req.user.role === 'instructor') {
        if (
          !course.instructor ||
          course.instructor.toString() !== req.user._id.toString()
        ) {
          return res.status(403).json({
            message: 'You can only access chats for your own courses.',
          });
        }
      } else if (req.user.role === 'student') {
        const enrolled = await Enrollment.findOne({
          student: req.user._id,
          course: course._id,
        });
        if (!enrolled) {
          return res.status(403).json({
            message: 'Enroll in this course to view its class messages.',
          });
        }
      }
      // Admin can view any course group chat

      filter = { scope: 'course', course: course._id };
    } else if (scope === 'direct') {
      if (!targetId) {
        return res.status(400).json({ message: 'targetId is required.' });
      }
      const meId = req.user._id;
      // Match both newer (senderId <-> recipientId) and legacy (instructor <-> student) records
      filter = {
        scope: 'direct',
        $or: [
          { senderId: meId, recipientId: targetId },
          { senderId: targetId, recipientId: meId },
          ...(req.user.role === 'instructor'
            ? [{ instructor: meId, student: targetId }]
            : req.user.role === 'student'
              ? [{ instructor: targetId, student: meId }]
              : []),
        ],
      };
    }

    const messages = await Message.find(filter).sort({ createdAt: 1 }).limit(200);

    return res.status(200).json({
      messages: messages.map((m) => ({
        ...m.toObject(),
        id: m._id,
        isMine: m.senderId.toString() === req.user._id.toString(),
      })),
    });
  } catch (error) {
    console.error('Get messages error:', error.message);
    return res.status(500).json({ message: 'Failed to load messages.' });
  }
};

// @desc    Send a message (broadcast, course group, or direct 1-to-1)
// @route   POST /api/messages
// @access  Private (Admin, Instructor, or Student)
const sendMessage = async (req, res) => {
  try {
    const { scope, courseId, targetId, text } = req.body;

    if (!text || !text.trim()) {
      return res.status(400).json({ message: 'Please enter a message.' });
    }

    if (!['all', 'course', 'direct'].includes(scope)) {
      return res.status(400).json({ message: 'Invalid message scope.' });
    }

    const docData = {
      scope,
      senderId: req.user._id,
      senderName: req.user.name,
      senderRole: req.user.role,
      text: text.trim(),
    };

    if (scope === 'all') {
      // Admin and Instructors can post announcements to ALL users
      if (!['admin', 'instructor'].includes(req.user.role)) {
        return res.status(403).json({
          message:
            'Only admins and instructors can send announcements to everyone.',
        });
      }
      if (req.user.role === 'instructor') {
        docData.instructor = req.user._id;
      }
    } else if (scope === 'course') {
      if (!courseId) {
        return res.status(400).json({ message: 'courseId is required.' });
      }
      const course = await Course.findById(courseId);
      if (!course) {
        return res.status(404).json({ message: 'Course not found.' });
      }

      if (req.user.role === 'instructor') {
        if (
          !course.instructor ||
          course.instructor.toString() !== req.user._id.toString()
        ) {
          return res.status(403).json({
            message: 'You can only message students in your own courses.',
          });
        }
        docData.instructor = req.user._id;
      } else if (req.user.role === 'student') {
        const enrolled = await Enrollment.findOne({
          student: req.user._id,
          course: course._id,
        });
        if (!enrolled) {
          return res.status(403).json({
            message: 'Enroll in this course to send messages here.',
          });
        }
        docData.student = req.user._id;
      }
      // Admin can message any course group
      docData.course = course._id;
    } else if (scope === 'direct') {
      if (!targetId) {
        return res.status(400).json({ message: 'targetId is required.' });
      }
      const found = await findAnyUserById(targetId);
      if (!found) {
        return res.status(404).json({ message: 'Recipient not found.' });
      }

      docData.recipientId = found.user._id;
      // Preserve legacy instructor/student fields for Instructor <-> Student chats
      if (req.user.role === 'instructor') docData.instructor = req.user._id;
      if (req.user.role === 'student') docData.student = req.user._id;
      if (found.role === 'instructor') docData.instructor = found.user._id;
      if (found.role === 'student') docData.student = found.user._id;
    }

    const message = await Message.create(docData);

    return res.status(201).json({
      message: {
        ...message.toObject(),
        id: message._id,
        isMine: true,
      },
    });
  } catch (error) {
    console.error('Send message error:', error.message);
    return res.status(500).json({ message: 'Failed to send message.' });
  }
};

module.exports = {
  getContacts,
  getMessages,
  sendMessage,
};
