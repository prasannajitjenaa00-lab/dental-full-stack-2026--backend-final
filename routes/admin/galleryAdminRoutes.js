const express = require("express");
const router = express.Router();
const { uploadGalleryImage } = require("../../middleware/upload");
const ctrl = require("../../controllers/galleryController");

router.get("/", ctrl.getAll);
router.get("/:id", ctrl.getOne);
router.post("/", uploadGalleryImage.single("image"), ctrl.createOne);
router.put("/:id", ctrl.updateOne);
router.delete("/:id", ctrl.deleteOne);

module.exports = router;
