const { createCanvas } = require('canvas');
const fs = require('fs');
const path = require('path');

const sizes = [16, 32, 48, 128];

function drawIcon(ctx, size) {
  const scale = size / 128;
  
  // Background - rounded rectangle with indigo gradient
  const gradient = ctx.createLinearGradient(0, 0, size, size);
  gradient.addColorStop(0, '#6366F1');
  gradient.addColorStop(1, '#4F46E5');
  
  ctx.fillStyle = gradient;
  ctx.beginPath();
  const radius = 28 * scale;
  ctx.moveTo(radius, 0);
  ctx.lineTo(size - radius, 0);
  ctx.quadraticCurveTo(size, 0, size, radius);
  ctx.lineTo(size, size - radius);
  ctx.quadraticCurveTo(size, size, size - radius, size);
  ctx.lineTo(radius, size);
  ctx.quadraticCurveTo(0, size, 0, size - radius);
  ctx.lineTo(0, radius);
  ctx.quadraticCurveTo(0, 0, radius, 0);
  ctx.closePath();
  ctx.fill();
  
  // Grid pattern (representing design comparison)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  
  // Top-left square with rounded corners
  roundRect(ctx, 24 * scale, 28 * scale, 26 * scale, 26 * scale, 6 * scale);
  ctx.fill();
  
  // Bottom-left square
  roundRect(ctx, 24 * scale, 58 * scale, 26 * scale, 26 * scale, 6 * scale);
  ctx.fill();
  
  // Bottom-right square
  roundRect(ctx, 54 * scale, 58 * scale, 26 * scale, 26 * scale, 6 * scale);
  ctx.fill();
  
  // Top-right square
  roundRect(ctx, 78 * scale, 28 * scale, 26 * scale, 26 * scale, 6 * scale);
  ctx.fill();
  
  // Center square (success green - represents match/check)
  ctx.fillStyle = '#34D399';
  roundRect(ctx, 54 * scale, 28 * scale, 26 * scale, 26 * scale, 6 * scale);
  ctx.fill();
  
  // Checkmark circle background
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(96 * scale, 96 * scale, 22 * scale, 0, Math.PI * 2);
  ctx.fill();
  
  // Checkmark
  ctx.strokeStyle = '#34D399';
  ctx.lineWidth = Math.max(2, 4 * scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(86 * scale, 96 * scale);
  ctx.lineTo(93 * scale, 103 * scale);
  ctx.lineTo(107 * scale, 89 * scale);
  ctx.stroke();
}

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

const iconsDir = path.join(__dirname, '..', 'icons');

for (const size of sizes) {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  
  drawIcon(ctx, size);
  
  const buffer = canvas.toBuffer('image/png');
  const filename = path.join(iconsDir, `icon${size}.png`);
  fs.writeFileSync(filename, buffer);
  console.log(`Generated: icon${size}.png`);
}

console.log('\nAll icons generated successfully!');
