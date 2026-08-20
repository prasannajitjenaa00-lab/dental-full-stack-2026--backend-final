const express = require("express");
const router = express.Router();
const ctrl = require("../../controllers/billController");

router.get("/", ctrl.getBills);
router.post("/", ctrl.createBill);
router.get("/:id", ctrl.getBill);
router.patch("/:id/payment", ctrl.updatePayment);
router.delete("/:id", ctrl.deleteBill);
router.get("/:id/download", ctrl.downloadBill);
router.get("/:id/whatsapp-link", ctrl.getWhatsappLink);

module.exports = router;
