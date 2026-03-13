const { createCanvas } = require('canvas');
const fs = require('fs');
const path = require('path');

const sizes = [16, 32, 48, 128];

function drawIcon(ctx, size) {
  const scale = size / 128;
  
  // Background - rounded rectangle
  ctx.fillStyle = '#0066FF';
  ctx.beginPath();
  const radius = 16 * scale;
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
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  
  // Top-left square
  ctx.fillRect(24 * scale, 28 * scale, 28 * scale, 28 * scale);
  
  // Bottom-left square
  ctx.fillRect(24 * scale, 60 * scale, 28 * scale, 28 * scale);
  
  // Bottom-right square
  ctx.fillRect(56 * scale, 60 * scale, 28 * scale, 28 * scale);
  
  // Top-right square
  ctx.fillRect(76 * scale, 28 * scale, 28 * scale, 28 * scale);
  
  // Center square (green - represents match/check)
  ctx.fillStyle = '#22C55E';
  ctx.fillRect(56 * scale, 28 * scale, 28 * scale, 28 * scale);
  
  // Checkmark circle background
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(96 * scale, 96 * scale, 22 * scale, 0, Math.PI * 2);
  ctx.fill();
  
  // Checkmark
  ctx.strokeStyle = '#22C55E';
  ctx.lineWidth = Math.max(2, 4 * scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(86 * scale, 96 * scale);
  ctx.lineTo(93 * scale, 103 * scale);
  ctx.lineTo(107 * scale, 89 * scale);
  ctx.stroke();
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
