// Patient.js has no human-friendly "Patient ID" field, and we must not modify
// existing modules. This derives a stable, display-only code from the Mongo
// ObjectId so receptionists have something short to search/read (e.g. DEN-4F2A1C).

function getPatientCode(id) {
  return `DEN-${id.toString().slice(-6).toUpperCase()}`;
}

function matchesPatientCode(id, query) {
  const code = query.trim().toUpperCase().replace(/^DEN-/, "");
  return getPatientCode(id).endsWith(code);
}

module.exports = { getPatientCode, matchesPatientCode };
