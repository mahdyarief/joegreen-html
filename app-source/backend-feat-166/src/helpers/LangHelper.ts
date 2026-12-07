import fs from 'fs';
import path from 'path';
import config from '../config/AllConfig';

interface Translations {
  [key: string]: string;
}

class LangHelper {
  private translations: Translations = {};

  constructor() {
    this.loadTranslations();
  }

  private loadTranslations() {
    const lang = config.env.LANG_ACTIVE;
    const filePath = path.join(process.cwd(), 'locales', `${lang}.json`);
    // const filePath = path.join(__dirname, '..', '..', 'locales', `${lang}.json`);
    try {
      const data = fs.readFileSync(filePath, 'utf-8');
      this.translations = JSON.parse(data);
    } catch (error) {
      console.error(`Error loading translations for language ${lang}:`, error);
      // Fallback to empty object or default
    }
  }

  /**
   * Translate a key with optional parameter interpolation
   * @param key - Translation key
   * @param params - Optional parameters for interpolation (e.g., { entity: 'Note' })
   * @returns Translated string with interpolated values
   * @example t('EntityNotFound', { entity: 'Note' }) => "Note not found"
   */
  t(key: string, params?: Record<string, string>): string {
    let text = this.translations[key] || key; // Return key if not found

    // Interpolate parameters using {{key}} syntax
    if (params) {
      Object.entries(params).forEach(([paramKey, value]) => {
        text = text.replace(new RegExp(`{{${paramKey}}}`, 'g'), value)
      })
    }

    return text
  }
}

export const langHelper = new LangHelper();