import { handleGallery } from './youtube-gallery.js';

export default function handler(req, res) {
  return handleGallery(req, res, 'cron');
}
