const express = require("express");
const router = express.Router();
const { submitMessage } = require("../controllers/contactController");

// PUBLIC - website contact form. Mounted at /api/contact
router.post("/", submitMessage);

module.exports = router;
