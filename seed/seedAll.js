require("dotenv").config();
const mongoose = require("mongoose");
const { v4: uuidv4 } = require("uuid");

const Admin = require("../models/Admin");
const Doctor = require("../models/Doctor");
const Service = require("../models/Service");
const Review = require("../models/Review");
const Setting = require("../models/Setting");
const Patient = require("../models/Patient");
const Appointment = require("../models/Appointment");
const DentalRecord = require("../models/DentalRecord");
const Bill = require("../models/Bill");

async function run() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log("[Seed] Connected to database...");

  // 1. Seed Superadmin
  const email = (process.env.ADMIN_EMAIL || "admin@smilecare.in").toLowerCase();
  let admin = await Admin.findOne({ email });

  if (!admin) {
    admin = await Admin.create({
      name: process.env.ADMIN_NAME || "Dr. Chinmaya",
      email,
      password: process.env.ADMIN_PASSWORD || "change_this_password",
      role: "superadmin",
    });
    console.log(`[Seed] Superadmin created: ${email}`);
  } else {
    console.log(`[Seed] Superadmin already exists: ${email}`);
  }

  // 2. Seed Settings
  const settingKey = "site_settings";
  const settingsData = {
    key: settingKey,
    clinicName: process.env.CLINIC_NAME || "The ODontologist - Smile Makers",
    tagline: "Smile Makers Dental Clinic",
    address: process.env.CLINIC_ADDRESS || "Infront of Suzuki Showroom, Gajapati Nagar St, Baidyanath Nagar, Ayodhya Nagar, Brahmapur, Odisha 760010",
    phone: process.env.CLINIC_PHONE || "+91 80185 17617",
    whatsappNumber: process.env.WHATSAPP_CLINIC_NUMBER || "918018517617",
    email: process.env.CLINIC_EMAIL || "care@smilecare.in",
    workingHours: "Mon - Sat: 9:00 AM - 1:00 PM, 4:00 PM - 8:30 PM",
    socialLinks: {
      facebook: "https://facebook.com/smilecare",
      instagram: "https://instagram.com/smilecare",
      twitter: "https://twitter.com/smilecare",
      youtube: "https://youtube.com/smilecare",
    },
    logo: "",
    mapEmbedUrl: "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3768.123!2d84.79321!3d19.31496!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x0%3A0x0!2zMTnCsDE4JzUzLjkiTiA4NMKwNDcnMzUuNiJF!5e0!3m2!1sen!2sin!4v1625000000000!5m2!1sen!2sin",
    maintenanceMode: false,
  };

  const existingSettings = await Setting.findOne({ key: settingKey });
  if (!existingSettings) {
    await Setting.create(settingsData);
    console.log("[Seed] Site settings created");
  } else {
    await Setting.updateOne({ key: settingKey }, settingsData);
    console.log("[Seed] Site settings updated");
  }

  // 3. Seed Doctors
  console.log("[Seed] Re-seeding doctors...");
  await Doctor.deleteMany({});
  const doc1 = await Doctor.create({
    name: "Dr. Chinmaya",
    designation: "Chief Dentist",
    specialization: "Prosthodontist & Implantologist",
    qualification: "BDS, MDS",
    experienceYears: 8,
    bio: "Dr. Chinmaya is a specialist in implants and prosthetic rehabilitation with over 8 years of clinical excellence.",
    photo: "",
    phone: "+91 80185 17617",
    email: "chinmaya@smilecare.in",
    isActive: true,
    displayOrder: 1,
  });

  const doc2 = await Doctor.create({
    name: "Dr. Akanksha",
    designation: "Associate Dentist",
    specialization: "General & Cosmetic Dentistry",
    qualification: "BDS",
    experienceYears: 5,
    bio: "Dr. Akanksha specializes in root canals, aesthetic fillings, and pediatric dentistry.",
    photo: "",
    phone: "+91 80185 17618",
    email: "akanksha@smilecare.in",
    isActive: true,
    displayOrder: 2,
  });
  console.log("[Seed] Doctors seeded");

  // 4. Seed Services
  console.log("[Seed] Re-seeding services...");
  await Service.deleteMany({});
  const services = [
    {
      title: "Root Canal Treatment",
      description: "Painless single-sitting root canal therapy using advanced rotary endodontics.",
      icon: "Activity",
      image: "",
      priceFrom: 2500,
      isActive: true,
      displayOrder: 1,
    },
    {
      title: "Dental Implants",
      description: "Replace missing teeth permanently with biocompatible titanium implants.",
      icon: "Shield",
      image: "",
      priceFrom: 18000,
      isActive: true,
      displayOrder: 2,
    },
    {
      title: "Orthodontics (Braces)",
      description: "Align your teeth with high-quality metal, ceramic, or invisible aligners.",
      icon: "Sparkles",
      image: "",
      priceFrom: 25000,
      isActive: true,
      displayOrder: 3,
    },
    {
      title: "Dental Crowns & Bridges",
      description: "Protect and restore damaged or missing teeth with durable zirconium crowns.",
      icon: "Award",
      image: "",
      priceFrom: 3500,
      isActive: true,
      displayOrder: 4,
    },
    {
      title: "Teeth Whitening & Veneers",
      description: "Transform your smile with professional bleaching and cosmetic dental veneers.",
      icon: "Heart",
      image: "",
      priceFrom: 5000,
      isActive: true,
      displayOrder: 5,
    },
    {
      title: "Tooth Extraction & Surgery",
      description: "Safe and surgical removal of wisdom teeth and decayed roots under local anesthesia.",
      icon: "Flame",
      image: "",
      priceFrom: 800,
      isActive: true,
      displayOrder: 6,
    },
  ];
  await Service.insertMany(services);
  console.log("[Seed] Services seeded");

  // 5. Seed Reviews
  console.log("[Seed] Re-seeding reviews...");
  await Review.deleteMany({});
  const reviews = [
    {
      patientName: "Amit Kumar",
      rating: 5,
      text: "Had a great experience with my root canal treatment. Dr. Akanksha made the process completely painless!",
      photo: "",
      isApproved: true,
      isFeatured: true,
      source: "website",
    },
    {
      patientName: "Priya Sharma",
      rating: 5,
      text: "Dr. Chinmaya is amazing. Got my implants done here, and the recovery was very smooth. Best clinic in Brahmapur!",
      photo: "",
      isApproved: true,
      isFeatured: true,
      source: "website",
    },
    {
      patientName: "Ranjan Das",
      rating: 5,
      text: "Very neat and clean clinic with helpful staff. Prices are reasonable and the treatments are top-notch.",
      photo: "",
      isApproved: true,
      isFeatured: true,
      source: "admin",
    },
  ];
  await Review.insertMany(reviews);
  console.log("[Seed] Reviews seeded");

  // 6. Seed Patients, Appointments, Dental Records, Bills
  console.log("[Seed] Re-seeding clinical data (patients, appointments, records, bills)...");
  await Patient.deleteMany({});
  await Appointment.deleteMany({});
  await DentalRecord.deleteMany({});
  await Bill.deleteMany({});

  const p1 = await Patient.create({
    name: "Rajesh Mohanty",
    phone: "9876543210",
    email: "rajesh@gmail.com",
    age: 42,
    gender: "male",
    address: "Baidyanath Nagar, Brahmapur",
    bloodGroup: "O+",
    medicalHistory: "Hypertension",
    notes: [{ text: "Sensitive teeth. Patient is anxious about dental chairs." }],
    isActive: true,
  });

  const p2 = await Patient.create({
    name: "Sasmita Patra",
    phone: "8765432109",
    email: "sasmita@yahoo.com",
    age: 29,
    gender: "female",
    address: "Gajapati Nagar, Brahmapur",
    bloodGroup: "A+",
    medicalHistory: "None",
    notes: [],
    isActive: true,
  });

  const p3 = await Patient.create({
    name: "Aman Sen",
    phone: "7654321098",
    email: "aman@gmail.com",
    age: 12,
    gender: "male",
    address: "Ayodhya Nagar, Brahmapur",
    bloodGroup: "B+",
    medicalHistory: "Penicillin allergy",
    notes: [{ text: "Required parent present during treatment." }],
    isActive: true,
  });

  // Create Appointments
  const app1 = await Appointment.create({
    patient: p1._id,
    name: p1.name,
    phone: p1.phone,
    email: p1.email,
    treatment: "Root Canal Treatment",
    doctor: doc1._id,
    preferredDate: "2026-07-01",
    message: "Sharp pain in lower left molar.",
    status: "completed",
    source: "website",
    shareToken: uuidv4(),
    adminNotes: "Root canal therapy completed on tooth 36.",
  });

  const app2 = await Appointment.create({
    patient: p2._id,
    name: p2.name,
    phone: p2.phone,
    email: p2.email,
    treatment: "Teeth Whitening & Veneers",
    doctor: doc2._id,
    preferredDate: "2026-07-15",
    message: "Interested in aesthetic whitening before an event.",
    status: "approved",
    source: "phone",
    shareToken: uuidv4(),
    adminNotes: "Scheduled for 11:30 AM.",
  });

  const app3 = await Appointment.create({
    patient: p3._id,
    name: p3.name,
    phone: p3.phone,
    email: p3.email,
    treatment: "Orthodontics (Braces)",
    doctor: doc1._id,
    preferredDate: "2026-07-20",
    message: "Consultation for braces.",
    status: "pending",
    source: "website",
    shareToken: uuidv4(),
    adminNotes: "",
  });

  // Dental Record for Patient 1
  await DentalRecord.create({
    patient: p1._id,
    visitDate: new Date("2026-07-01T10:30:00.000Z"),
    chiefComplaint: "Severe pain in lower left molar (tooth 36) for 3 days.",
    diagnosis: "Irreversible pulpitis in tooth 36.",
    treatmentPlan: "Single sitting root canal treatment followed by zirconia crown.",
    medicinePrescribed: "Amoxicillin 500mg TDS x 5 days, Ibuprofen 400mg BD x 3 days.",
    treatmentStatus: "completed",
    teeth: [
      {
        toothNumber: 36,
        condition: "root_canal",
        diagnosis: "Irreversible pulpitis",
        treatment: "Root Canal Treatment",
        treatmentStatus: "completed",
        notes: "Obturation done, temporary filling placed.",
      }
    ],
    doctor: doc1._id,
    clinicalNotes: "Patient tolerated the procedure well. Advised soft diet.",
    nextAppointmentDate: new Date("2026-07-10T11:00:00.000Z"),
    createdBy: admin._id,
  });

  // Bill for Patient 1
  await Bill.create({
    invoiceNumber: "INV-2026-0001",
    patient: p1._id,
    appointment: app1._id,
    items: [
      {
        treatment: "Single-Sitting Root Canal Treatment",
        quantity: 1,
        unitPrice: 2500,
      },
      {
        treatment: "Zirconia Crown Placement",
        quantity: 1,
        unitPrice: 3500,
      }
    ],
    subtotal: 6000,
    discountPercent: 10,
    discountAmount: 600,
    taxPercent: 0,
    taxAmount: 0,
    total: 5400,
    amountPaid: 5400,
    paymentStatus: "paid",
    paymentMethod: "upi",
    pdfPath: "",
    shareToken: uuidv4(),
    notes: "Discount applied as special inaugural offer.",
    createdBy: admin._id,
  });

  console.log("[Seed] Clinical data seeded successfully!");
  console.log("[Seed] Database seeding complete.");
  await mongoose.disconnect();
  process.exit(0);
}

run().catch((err) => {
  console.error("[Seed] Failed:", err);
  process.exit(1);
});
