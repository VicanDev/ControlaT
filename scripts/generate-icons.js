import sharp from 'sharp';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const svgPath = path.resolve(__dirname, '../public/controlat-logo.svg');
const publicDir = path.resolve(__dirname, '../public');

async function generateIcons() {
    console.log('Generating icons...');

    if (!fs.existsSync(svgPath)) {
        console.error('Error: SVG source not found at', svgPath);
        process.exit(1);
    }

    // Generate 192x192
    await sharp(svgPath)
        .resize(192, 192)
        .png()
        .toFile(path.join(publicDir, 'pwa-192x192.png'));
    console.log('Created pwa-192x192.png');

    // Generate 512x512
    await sharp(svgPath)
        .resize(512, 512)
        .png()
        .toFile(path.join(publicDir, 'pwa-512x512.png'));
    console.log('Created pwa-512x512.png');

    // Create Apple Touch Icon (180x180) - important for iOS
    await sharp(svgPath)
        .resize(180, 180)
        .png()
        .toFile(path.join(publicDir, 'apple-touch-icon.png'));
    console.log('Created apple-touch-icon.png');
}

generateIcons().catch(console.error);
