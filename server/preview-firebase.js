const productionProject = 'children-of-god-97184';
const publicFields = ['apiKey', 'authDomain', 'projectId', 'appId', 'storageBucket', 'messagingSenderId', 'measurementId'];

export function isPreview(env = process.env) {
  return env.VERCEL_ENV === 'preview' || env.VERCEL_TARGET_ENV === 'preview';
}

export function previewFirebaseConfig(value) {
  if (!value) return null;
  const config = JSON.parse(value);
  if (config.projectId === productionProject ||
      !['apiKey', 'authDomain', 'projectId', 'appId'].every(key => typeof config[key] === 'string' && config[key])) {
    throw new Error('Preview requires an isolated Firebase web app');
  }
  return Object.fromEntries(publicFields.filter(key => typeof config[key] === 'string').map(key => [key, config[key]]));
}
