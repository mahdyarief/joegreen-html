// @ts-ignore
import packageJson from '../../package.json'

const APP_NAME = 'Joegreen';
const APP_CODENAME = APP_NAME;

const APP_VERSION = process.env.npm_package_version || packageJson.version || '0.0.1';

export default {
  APP_NAME,
  APP_CODENAME,
  APP_VERSION,
};