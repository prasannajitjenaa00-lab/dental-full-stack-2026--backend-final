const Review = require("../models/Review");
const crudFactory = require("../utils/crudFactory");

module.exports = crudFactory(Review, { searchFields: ["patientName", "text"] });
