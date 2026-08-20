const express = require("express");
const router = express.Router();
const ctrl = require("../../controllers/contactController");

router.get("/", ctrl.getMessages);
router.patch("/:id/read", ctrl.markRead);
router.patch("/:id/replied", ctrl.markReplied);
router.delete("/:id", ctrl.deleteMessage);

module.exports = router;
