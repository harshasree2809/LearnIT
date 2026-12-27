const dotenv = require('dotenv');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const connectDB = require('./config/db');
const Instructor = require('./models/Instructor');
const Student = require('./models/Student');
const Course = require('./models/Course');
const Material = require('./models/Material');

dotenv.config();

// Seeds demo Instructor, Student, and a sample published Course for testing.
// NOTE: Admin accounts are intentionally NOT seeded in code.
// Insert your Admin document manually into the "admins" collection in MongoDB.
const seedDemoData = async () => {
  await connectDB();
  const hashedPassword = await bcrypt.hash('password123', 10);

  // 1. Active Instructor (approved & can log in)
  let activeInstructor = await Instructor.findOne({
    email: 'instructor@learntrack.ai',
  });
  if (!activeInstructor) {
    activeInstructor = await Instructor.create({
      name: 'Dr. Priya Nair',
      email: 'instructor@learntrack.ai',
      phone: '9876543210',
      password: hashedPassword,
      qualification: 'Ph.D. in AI',
      specialization: 'React & Full Stack Development',
      experience: 6,
      department: 'Computer Science',
      profileImage: '/avatars/avatar-2.svg',
      status: 'active',
    });
    console.log('Created ACTIVE Instructor: instructor@learntrack.ai');
  } else {
    activeInstructor.status = 'active';
    await activeInstructor.save();
    console.log('Ensured ACTIVE Instructor: instructor@learntrack.ai');
  }

  // 2. Pending Instructor (blocked from login until Admin approves)
  let pendingInstructor = await Instructor.findOne({
    email: 'pending@learntrack.ai',
  });
  if (!pendingInstructor) {
    pendingInstructor = await Instructor.create({
      name: 'Rahul Kumar',
      email: 'pending@learntrack.ai',
      phone: '9988776655',
      password: hashedPassword,
      qualification: 'M.Tech',
      specialization: 'Full Stack Web Development',
      experience: 4,
      department: 'CSE',
      profileImage: '/avatars/avatar-3.svg',
      status: 'pending',
    });
    console.log('Created PENDING Instructor: pending@learntrack.ai');
  } else {
    pendingInstructor.status = 'pending';
    await pendingInstructor.save();
    console.log('Ensured PENDING Instructor: pending@learntrack.ai');
  }

  // 3. Active Student (can log in immediately)
  let student = await Student.findOne({ email: 'student@learntrack.ai' });
  if (!student) {
    student = await Student.create({
      name: 'Harsha Sree',
      email: 'student@learntrack.ai',
      phone: '9123456780',
      password: hashedPassword,
      rollNumber: '22ABC123',
      college: 'Malla Reddy University',
      department: 'CSE',
      yearOfStudy: '4th Year',
      section: 'A',
      status: 'active',
    });
    console.log('Created ACTIVE Student: student@learntrack.ai');
  } else {
    student.status = 'active';
    await student.save();
    console.log('Ensured ACTIVE Student: student@learntrack.ai');
  }

  // 4. Sample Published Course + Materials (owned by activeInstructor)
  let course = await Course.findOne({
    title: 'React Development',
    instructor: activeInstructor._id,
  });
  if (!course) {
    course = await Course.create({
      title: 'React Development',
      description:
        'Learn modern React from fundamentals to hooks, component design, and state management.',
      category: 'Web Development',
      topics: ['Introduction', 'Components', 'Props', 'State', 'Hooks'],
      instructor: activeInstructor._id,
      status: 'published',
    });
    console.log('Created sample PUBLISHED Course: React Development');

    await Material.insertMany([
      {
        title: 'React Introduction & JSX',
        description: 'Official quick-start guide to React components and JSX.',
        topic: 'Introduction',
        contentUrl: 'https://react.dev/learn',
        course: course._id,
        uploadedBy: activeInstructor._id,
      },
      {
        title: 'Components & Props',
        description: 'How to pass data between reusable components using props.',
        topic: 'Props',
        contentUrl: 'https://react.dev/learn/passing-props-to-a-component',
        course: course._id,
        uploadedBy: activeInstructor._id,
      },
      {
        title: 'State & Hooks Basics',
        description: 'Understanding useState and useEffect with practical examples.',
        topic: 'Hooks',
        contentUrl: 'https://react.dev/learn/state-a-components-memory',
        course: course._id,
        uploadedBy: activeInstructor._id,
      },
    ]);
    console.log('Added 3 sample learning materials to React Development.');
  } else {
    console.log('Sample Course already exists: React Development');
  }

  await mongoose.connection.close();
  console.log('Seeding completed.');
};

seedDemoData().catch((error) => {
  console.error('Seed error:', error.message);
  process.exit(1);
});
