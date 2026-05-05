import json
import os
import base64
from datetime import datetime
from http.server import BaseHTTPRequestHandler
import requests
from io import BytesIO
from PIL import Image

class handler(BaseHTTPRequestHandler):
    def do_POST(self):
        content_length = int(self.headers.get('Content-Length', 0))
        body = self.rfile.read(content_length)

        try:
            data = json.loads(body.decode('utf-8'))
        except:
            self.send_response(400)
            self.send_header('Content-type', 'application/json')
            self.end_headers()
            self.wfile.write(json.dumps({'error': 'Invalid JSON'}).encode())
            return

        prompt = data.get('prompt', '')
        width = data.get('width', 1080)
        height = data.get('height', 1080)
        style = data.get('style', 'photorealistic')

        if not prompt:
            self.send_response(400)
            self.send_header('Content-type', 'application/json')
            self.end_headers()
            self.wfile.write(json.dumps({'error': 'Missing prompt'}).encode())
            return

        # Generate image via Replicate API
        replicate_token = os.getenv('REPLICATE_API_TOKEN')
        if not replicate_token:
            self.send_response(500)
            self.send_header('Content-type', 'application/json')
            self.end_headers()
            self.wfile.write(json.dumps({'error': 'Missing REPLICATE_API_TOKEN'}).encode())
            return

        try:
            # Call Replicate API for SDXL
            headers = {
                'Authorization': f'Token {replicate_token}',
                'Content-Type': 'application/json'
            }

            request_body = {
                'version': 'a35f7d18d40312dc4e6e3527900fc4b5d5b16e756280b87c736bd31ce018e4bb',  # SDXL v0.9
                'input': {
                    'prompt': prompt,
                    'width': width,
                    'height': height,
                    'num_outputs': 1,
                    'scheduler': 'K_EULER',
                    'num_inference_steps': 50,
                    'guidance_scale': 7.5
                }
            }

            response = requests.post(
                'https://api.replicate.com/v1/predictions',
                json=request_body,
                headers=headers,
                timeout=300
            )

            if response.status_code not in [200, 201]:
                self.send_response(500)
                self.send_header('Content-type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'error': f'Replicate API error: {response.text}'}).encode())
                return

            prediction = response.json()

            # Poll for completion
            while prediction['status'] not in ['succeeded', 'failed']:
                import time
                time.sleep(1)
                poll_response = requests.get(
                    f'https://api.replicate.com/v1/predictions/{prediction["id"]}',
                    headers=headers,
                    timeout=10
                )
                prediction = poll_response.json()

            if prediction['status'] == 'failed':
                self.send_response(500)
                self.send_header('Content-type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'error': 'Image generation failed'}).encode())
                return

            # Get image URL from output
            image_url = prediction['output'][0] if prediction.get('output') else None

            if not image_url:
                self.send_response(500)
                self.send_header('Content-type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'error': 'No image in response'}).encode())
                return

            # Download and convert to base64
            img_response = requests.get(image_url, timeout=30)
            img_response.raise_for_status()
            img_data = base64.b64encode(img_response.content).decode()

            content_id = f"image-{datetime.utcnow().timestamp()}"

            response_data = {
                'content_id': content_id,
                'type': 'image',
                'url': image_url,
                'base64': img_data,
                'dimensions': f'{width}x{height}',
                'status': 'completed',
                'prompt': prompt,
                'timestamp': datetime.utcnow().isoformat()
            }

            self.send_response(200)
            self.send_header('Content-type', 'application/json')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            self.wfile.write(json.dumps(response_data).encode())

        except Exception as e:
            self.send_response(500)
            self.send_header('Content-type', 'application/json')
            self.end_headers()
            self.wfile.write(json.dumps({'error': str(e)}).encode())

    def do_GET(self):
        if self.path == '/health':
            self.send_response(200)
            self.send_header('Content-type', 'application/json')
            self.end_headers()
            self.wfile.write(json.dumps({'status': 'healthy'}).encode())
        else:
            self.send_response(404)
            self.send_header('Content-type', 'application/json')
            self.end_headers()
            self.wfile.write(json.dumps({'error': 'Not found'}).encode())

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization')
        self.end_headers()
