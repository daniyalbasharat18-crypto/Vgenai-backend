const OpenAi = require("openai");
const ImageModel = require("../../models/ImageSchem");
const sharp = require("sharp");
const axios = require("axios");
const fs = require("fs");
require("dotenv").config();

const openai = new OpenAi({
  apiKey: process.env.apidalle,
});

// Helper function for error handling
const handleError = (res, error, message) => {
  console.error(`${message}:`, error.message);
  res.status(500).json({
    message,
    error: error.message,
  });
};

// Generate image from prompt and size
module.exports.textToImageGen = async (req, res) => {
  const {
    prompt,
    size = "256x256",
    outputWidth = 256,
    outputHeight = 256,
  } = req.body;

  try {
    const response = await openai.images.generate({
      prompt: prompt,
      n: 1,
      size: size,
    });

    if (!response.data || response.data.length === 0 || !response.data[0].url) {
      throw new Error("No images generated or response format incorrect");
    }

    const imageUrl = response.data[0].url;
    const imageResponse = await axios.get(imageUrl, {
      responseType: "arraybuffer",
    });
    const imageBuffer = Buffer.from(imageResponse.data, "binary");

    const resizedImageBuffer = await sharp(imageBuffer)
      .resize(outputWidth, outputHeight)
      .toBuffer();

    const newImage = new ImageModel({
      imageUrl,
      prompt,
      history: [prompt],
      outputSize: `${outputWidth}x${outputHeight}`,
    });

    await newImage.save();

    res.status(200).json({
      message: imageUrl,
      resizedImage: resizedImageBuffer.toString("base64"),
    });
  } catch (error) {
    handleError(res, error, "An error occurred while generating the image");
  }
};

// Resize existing image
module.exports.resizeImage = async (req, res) => {
  const { imageUrl, size } = req.body;

  if (!imageUrl || !size) {
    return res.status(400).json({ message: "imageUrl and size are required." });
  }

  const [width, height] = size.split("x").map(Number);

  if (isNaN(width) || isNaN(height) || width <= 0 || height <= 0) {
    return res.status(400).json({ message: "Invalid width or height." });
  }

  try {
    const imageResponse = await axios.get(imageUrl, {
      responseType: "arraybuffer",
    });
    if (!imageResponse.data) {
      throw new Error("Failed to retrieve image data.");
    }

    const imageBuffer = Buffer.from(imageResponse.data, "binary");

    const resizedImageBuffer = await sharp(imageBuffer)
      .resize(width, height)
      .toBuffer();

    res.status(200).json({
      originalImageUrl: imageUrl,
      resizedImageUrl: `data:image/png;base64,${resizedImageBuffer.toString(
        "base64"
      )}`,
    });
  } catch (error) {
    handleError(res, error, "An error occurred while resizing the image");
  }
};

// Edit image with prompt and mask
module.exports.editImage = async (req, res) => {
  const { prompt, size = "256x256" } = req.body;
  const { image, mask } = req.files;

  if (!prompt || !image || !mask) {
    return res
      .status(400)
      .json({ message: "Prompt, image, and mask are required." });
  }

  try {
    const imagePath = image[0].path;
    const maskPath = mask[0].path;
    const convertedImagePath = `${imagePath}-converted.png`;
    const convertedMaskPath = `${maskPath}-converted.png`;

    // Convert both image and mask to RGBA format and save
    await sharp(imagePath)
      .toFormat("png")
      .toColourspace("rgba")
      .toFile(convertedImagePath);

    await sharp(maskPath)
      .toFormat("png")
      .toColourspace("rgba")
      .toFile(convertedMaskPath);

    // Debugging: Log file info after conversion
    const imageInfo = await sharp(convertedImagePath).metadata();
    const maskInfo = await sharp(convertedMaskPath).metadata();
    console.log("Converted image info:", imageInfo);
    console.log("Converted mask info:", maskInfo);

    const response = await openai.images.edit({
      model: "dall-e-2",
      image: fs.createReadStream(convertedImagePath),
      mask: fs.createReadStream(convertedMaskPath),
      prompt,
      n: 1,
      size,
    });

    if (!response.data || response.data.length === 0 || !response.data[0].url) {
      throw new Error(
        "No edited images generated or response format incorrect"
      );
    }

    const editedImageUrl = response.data[0].url;

    // Save to database (if needed)
    const newImageEdit = new ImageModel({
      imageUrl: editedImageUrl,
      prompt,
      history: [prompt],
    });
    await newImageEdit.save();

    // Clean up the converted files
    fs.unlinkSync(convertedImagePath);
    fs.unlinkSync(convertedMaskPath);

    res.status(200).json({ message: editedImageUrl });
  } catch (error) {
    console.error("Image editing error:", error);
    res.status(500).json({
      message: "An error occurred while editing the image",
      error: error.message,
    });
  }
};
// Create a variation of an image
module.exports.createImageVariation = async (req, res) => {
  const { size = "256x256" } = req.body;
  const { image } = req.files;

  // Check that the image file is provided
  if (!image) {
    return res
      .status(400)
      .json({ message: "Image file is required to create a variation." });
  }

  try {
    const imagePath = image[0].path;
    const convertedImagePath = `${imagePath}-converted.png`;

    // Convert the image to RGBA format
    await sharp(imagePath)
      .toFormat("png")
      .toColourspace("rgba")
      .toFile(convertedImagePath);

    // Debugging: Log file info after conversion
    const imageInfo = await sharp(convertedImagePath).metadata();
    console.log("Converted image info for variation:", imageInfo);

    const response = await openai.images.createVariation({
      model: "dall-e-2",
      image: fs.createReadStream(convertedImagePath),
      n: 1,
      size,
    });

    if (!response.data || response.data.length === 0 || !response.data[0].url) {
      throw new Error(
        "No variation images generated or response format incorrect"
      );
    }

    const variationImageUrl = response.data[0].url;

    // Save to database (optional)
    const newImageVariation = new ImageModel({
      imageUrl: variationImageUrl,
      history: ["variation"],
    });
    await newImageVariation.save();

    // Clean up the converted file
    fs.unlinkSync(convertedImagePath);

    res.status(200).json({ message: variationImageUrl });
  } catch (error) {
    handleError(
      res,
      error,
      "An error occurred while creating an image variation"
    );
  }
};
