'use client';

import { useState, useRef, useEffect } from 'react';
import Image from 'next/image';

interface GeneratedImage {
  content_id: string;
  url: string;
  base64: string;
  prompt: string;
  timestamp: string;
}

export default function ImageGenerator() {
  const [prompt, setPrompt] = useState('');
  const [width, setWidth] = useState(1080);
  const [height, setHeight] = useState(1080);
  const [style, setStyle] = useState('photorealistic');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [images, setImages] = useState<GeneratedImage[]>([]);
  const [currentImage, setCurrentImage] = useState<GeneratedImage | null>(null);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await fetch('/api/content/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, width, height, style }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Generation failed');
      }

      const result = await response.json();
      setCurrentImage(result);
      setImages([result, ...images.slice(0, 9)]);
      setPrompt('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error generating image');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-6">
      <h1 className="text-3xl font-bold mb-8">Image Generator</h1>

      {/* Form */}
      <form onSubmit={handleGenerate} className="bg-slate-900 rounded-lg p-6 mb-8">
        <div className="mb-4">
          <label className="block text-sm font-medium mb-2">Prompt</label>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Describe the image you want to generate..."
            className="w-full px-4 py-2 bg-slate-800 border border-slate-700 rounded text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
            rows={3}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-sm font-medium mb-2">Width</label>
            <input
              type="number"
              value={width}
              onChange={(e) => setWidth(Math.min(1080, parseInt(e.target.value) || 256))}
              min="256"
              max="1080"
              step="256"
              className="w-full px-4 py-2 bg-slate-800 border border-slate-700 rounded text-white focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-2">Height</label>
            <input
              type="number"
              value={height}
              onChange={(e) => setHeight(Math.min(1080, parseInt(e.target.value) || 256))}
              min="256"
              max="1080"
              step="256"
              className="w-full px-4 py-2 bg-slate-800 border border-slate-700 rounded text-white focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="mb-6">
          <label className="block text-sm font-medium mb-2">Style</label>
          <select
            value={style}
            onChange={(e) => setStyle(e.target.value)}
            className="w-full px-4 py-2 bg-slate-800 border border-slate-700 rounded text-white focus:border-blue-500 focus:outline-none"
          >
            <option value="photorealistic">Photorealistic</option>
            <option value="artistic">Artistic</option>
            <option value="anime">Anime</option>
            <option value="digital-art">Digital Art</option>
            <option value="3d-render">3D Render</option>
          </select>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-900 border border-red-700 rounded text-red-200">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading || !prompt}
          className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-slate-700 text-white font-medium py-2 px-4 rounded transition-colors"
        >
          {loading ? 'Generating...' : 'Generate Image'}
        </button>
      </form>

      {/* Current Image */}
      {currentImage && (
        <div className="bg-slate-900 rounded-lg p-6 mb-8">
          <h2 className="text-xl font-bold mb-4">Generated Image</h2>
          <div className="relative w-full bg-slate-800 rounded mb-4" style={{ aspectRatio: `${width}/${height}` }}>
            <img
              src={`data:image/png;base64,${currentImage.base64}`}
              alt={currentImage.prompt}
              className="w-full h-full object-cover rounded"
            />
          </div>
          <p className="text-slate-400 text-sm mb-2">
            <strong>Prompt:</strong> {currentImage.prompt}
          </p>
          <p className="text-slate-500 text-xs">
            Generated: {new Date(currentImage.timestamp).toLocaleString()}
          </p>
        </div>
      )}

      {/* History */}
      {images.length > 0 && (
        <div className="bg-slate-900 rounded-lg p-6">
          <h2 className="text-xl font-bold mb-4">Recent Generations ({images.length})</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {images.map((img) => (
              <div
                key={img.content_id}
                onClick={() => setCurrentImage(img)}
                className="cursor-pointer rounded overflow-hidden hover:opacity-75 transition-opacity"
              >
                <div className="relative bg-slate-800" style={{ aspectRatio: `${img.url.split('x')[0]}/${img.url.split('x')[1]}` }}>
                  <img
                    src={`data:image/png;base64,${img.base64}`}
                    alt="thumbnail"
                    className="w-full h-full object-cover"
                  />
                </div>
                <p className="text-xs text-slate-400 truncate p-2">{img.prompt.substring(0, 30)}...</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
