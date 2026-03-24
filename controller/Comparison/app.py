from flask import Flask, request, jsonify
from flask_cors import CORS
import cv2
import numpy as np

app = Flask(__name__)

# Enable CORS for the specific frontend (React app) origin, methods, and headers
CORS(app, resources={r"/*": {"origins": "http://localhost:3000"}}, supports_credentials=True)

# Your existing image comparison code follows...


# Function to calculate sharpness
def calculate_sharpness(image):
    gray_image = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    return cv2.Laplacian(gray_image, cv2.CV_64F).var()

# Function to calculate pixel difference
def pixel_difference(imageA, imageB):
    diff = cv2.absdiff(imageA, imageB)
    non_zero_count = np.count_nonzero(diff)
    total_pixels = imageA.size
    diff_ratio = non_zero_count / total_pixels
    return diff_ratio * 100  # Percentage of pixel differences

# Function to resize images to the same dimensions
def resize_images(imageA, imageB):
    heightA, widthA = imageA.shape[:2]
    heightB, widthB = imageB.shape[:2]

    if (heightA, widthA) != (heightB, widthB):
        new_width = min(widthA, widthB)
        new_height = min(heightA, heightB)
        imageA = cv2.resize(imageA, (new_width, new_height))
        imageB = cv2.resize(imageB, (new_width, new_height))
    
    return imageA, imageB

# Load an image from file
def load_image(file):
    file_bytes = np.frombuffer(file.read(), np.uint8)
    image = cv2.imdecode(file_bytes, cv2.IMREAD_COLOR)
    if image is None:
        raise ValueError("Unable to load image from the provided file.")
    return image

@app.route('/compare', methods=['POST'])
def compare_images():
    if 'image1' not in request.files or 'image2' not in request.files:
        return jsonify({"error": "Both image1 and image2 files are required."}), 400

    image1_file = request.files['image1']
    image2_file = request.files['image2']

    try:
        imageA = load_image(image1_file)
        imageB = load_image(image2_file)
        
        # Get original dimensions
        heightA, widthA = imageA.shape[:2]
        heightB, widthB = imageB.shape[:2]
        
        # Calculate quality metrics
        sharpnessA = calculate_sharpness(imageA)
        sharpnessB = calculate_sharpness(imageB)

        # Resize images to the same dimensions
        imageA, imageB = resize_images(imageA, imageB)
        
        pixel_diff = pixel_difference(imageA, imageB)
        
        # Prepare response
        response = {
            "Image 1 Dimensions": f"{widthA}x{heightA}",
            "Image 1 Sharpness": round(sharpnessA, 2),
            "Image 2 Dimensions": f"{widthB}x{heightB}",
            "Image 2 Sharpness": round(sharpnessB, 2),
            "Pixel Difference (%)": round(pixel_diff, 2)
        }
        return jsonify(response)

    except Exception as e:
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    app.run(port=5002)
