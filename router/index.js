// routes.js

const multer = require("multer");
const upload = multer({ dest: "uploads/" }); // Adjust path if needed

const {
  oAuth,
  signUp,
  signIN,
  logout,
  changePassword,
  forgetPassword,
  verifySign,
  authenticateToken,
  History,
  Delete,
} = require("../controller");

const {
  textToImageGen,
  resizeImage,
  editImage,
  createImageVariation,
} = require("../controller/openAi/openAi");

const getGoogleAuthMiddleware = require("../middleware/googleOAuth");
const router = require("express").Router();

// Google OAuth route
router.get("/success", oAuth);

// Authentication routes
router.post("/signUp", signUp);
router.post("/signIn", signIN);
router.post("/signInverify", verifySign);
router.get("/session", authenticateToken);
router.get("/logout", logout);

// Password management routes
router.post("/change-password", changePassword);
router.post("/forget-password", forgetPassword);

// Image generation and editing routes
router.post("/text-to-image", textToImageGen);
router.post("/resize-image", resizeImage);

// Add multer middleware to handle file uploads for image editing
router.post(
  "/edit-image",
  upload.fields([{ name: "image" }, { name: "mask" }]),
  editImage
);
router.post(
  "/create-image-variation",
  upload.single("image"),
  createImageVariation
);

// User history and management routes
router.get("/history", History);
router.delete("/delete", Delete);

module.exports = router;
