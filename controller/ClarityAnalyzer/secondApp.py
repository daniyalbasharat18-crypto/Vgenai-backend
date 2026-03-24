from flask import Flask, request, jsonify
import cv2
import numpy as np
import os
from flask_cors import CORS
from werkzeug.utils import secure_filename

app = Flask(__name__)
CORS(app)

UPLOAD_FOLDER = 'uploads/'
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER

# Ensure the folder exists
if not os.path.exists(UPLOAD_FOLDER):
    os.makedirs(UPLOAD_FOLDER)

def analyze_image(image_path):
    image = cv2.imread(image_path)
    if image is None:
        return {"error": "Image not found"}

    pixel_analysis = {
        "height": image.shape[0],
        "width": image.shape[1],
        "channels": image.shape[2],
        "mean_pixel_value": np.mean(image),
        "std_pixel_value": np.std(image),
    }

    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    laplacian_var = cv2.Laplacian(gray, cv2.CV_64F).var()
    sharpness = "Sharp" if laplacian_var > 100 else "Blurry"

    distortion_analysis = {
        "laplacian_variance": laplacian_var,
        "status": "Potential Distortion" if laplacian_var < 100 else "Low Distortion"
    }

    quality_analysis = {
        "approx_quality_score": laplacian_var,
        "status": "Low Quality" if laplacian_var < 50 else "High Quality"
    }

    analysis_results = {
        "pixel_analysis": pixel_analysis,
        "sharpness": {
            "value": laplacian_var,
            "status": sharpness
        },
        "quality_analysis": quality_analysis,
        "distortion_analysis": distortion_analysis
    }

    return analysis_results

@app.route('/analyze-image', methods=['POST'])
def analyze_image_endpoint():
    if 'image' not in request.files:
        return jsonify({"error": "No image file provided"}), 400

    file = request.files['image']
    if file.filename == '':
        return jsonify({"error": "No selected file"}), 400

    filename = secure_filename(file.filename)
    filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
    file.save(filepath)

    analysis = analyze_image(filepath)
    os.remove(filepath)  # Clean up the uploaded file after analysis

    return jsonify(analysis)

if __name__ == '__main__':
    app.run(debug=True, port=5001)  # Ensure this is port 5001
