const express = require("express");
const session = require("express-session");
const morgan = require("morgan");
const mongoose = require("mongoose");
const cors = require("cors");
const compression = require("compression"); // Add compression
require("./middleware/googleOAuth");
const passport = require("./middleware/googleOAuth");
const router = require("./router");
require("dotenv").config();

const app = express();
app.use(cors());
app.use(compression()); // Use compression middleware

// Middleware
app.use(express.json({ limit: "100mb" })); // Increase limit to 100mb
app.use(express.urlencoded({ limit: "100mb", extended: true }));
app.use(morgan("dev"));
app.use(session({ secret: "cats" }));
app.use(passport.initialize());
app.use(passport.session());

// Enable CORS for all routes
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*"); // Update this in production
  res.setHeader("Access-Control-Allow-Headers", "*");
  res.setHeader(
    "Access-Control-Allow-Methods",
    "GET, POST, PUT, DELETE, PATCH"
  );
  next();
});

app.get(
  "/api/googlesignIn",
  passport.authenticate("google", {
    scope: ["email", "profile"],
    prompt: "select_account",
  })
);
app.get(
  "/auth/callback",
  passport.authenticate("google", {
    successRedirect: "/api/success",
    failureRedirect: "/auth/failure",
  })
);
app.use("/api", router);

mongoose
  .connect(process.env.URI, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(() => {
    console.log("Connected to MongoDB");
    app.listen(8000, () => {
      console.log(`Server is running on PORT: 8000`);
    });
  })
  .catch((err) => {
    console.error("Error connecting to MongoDB:", err);
  });

// Error handling for payload too large
app.use((err, req, res, next) => {
  if (err instanceof PayloadTooLargeError) {
    return res.status(413).json({ message: "Payload Too Large" });
  }
  next(err); // Pass on other errors
});
