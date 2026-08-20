const Doctor = require("../models/Doctor");
const crudFactory = require("../utils/crudFactory");

module.exports = crudFactory(Doctor, { searchFields: ["name", "specialization", "designation"] });
