import fs from 'fs'
import path from 'path'
import config from '../config/AllConfig'
import { CACHE_CLEAR_PATTERNS } from './cache/CacheKeyRegistry'
import appRedis from './redis/AppRedis'

interface CacheData {
  [key: string]: {
    value: any
    expiry?: number
  }
}

class CacheHelper {
  private cacheType: string
  private filePath: string

  constructor() {
    this.cacheType = config.env.CACHE_STORAGE
    this.filePath = path.join(__dirname, '..', '..', 'tmp', 'cache.json')

    if (this.cacheType === 'file') {
      this.ensureTmpDir()
    }
  }

  private ensureTmpDir() {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  private loadFileCache(): CacheData {
    try {
      if (fs.existsSync(this.filePath)) {
        const data = fs.readFileSync(this.filePath, 'utf-8');
        return JSON.parse(data);
      }
    } catch (error) {
      console.error('Error loading file cache:', error);
    }
    return {};
  }

  private saveFileCache(data: CacheData) {
    try {
      fs.writeFileSync(this.filePath, JSON.stringify(data, null, 2));
    } catch (error) {
      console.error('Error saving file cache:', error);
    }
  }

  async set(key: string, value: any, ttl?: number): Promise<void> {
    if (this.cacheType === 'redis') {
      if (ttl) {
        await appRedis.set(key, JSON.stringify(value), 'EX', ttl)
      } else {
        await appRedis.set(key, JSON.stringify(value));
      }
    } else if (this.cacheType === 'file') {
      const data = this.loadFileCache();
      data[key] = {
        value,
        expiry: ttl ? Date.now() + ttl * 1000 : undefined,
      };
      this.saveFileCache(data);
    }
  }


  async get(key: string): Promise<any | null> {
    if (this.cacheType === 'redis') {
      const value = await appRedis.get(key);
      return value ? JSON.parse(value) : null;
    } else if (this.cacheType === 'file') {
      const data = this.loadFileCache();
      const item = data[key];
      if (item) {
        if (item.expiry && Date.now() > item.expiry) {
          delete data[key];
          this.saveFileCache(data);
          return null;
        }
        return item.value;
      }
      return null;
    }
    return null;
  }

  async delete(key: string): Promise<void> {
    if (this.cacheType === 'redis') {
      await appRedis.del(key);
    } else if (this.cacheType === 'file') {
      const data = this.loadFileCache();
      delete data[key];
      this.saveFileCache(data);
    }
  }

  async clear(): Promise<void> {
    if (this.cacheType === 'redis') {
      // Clear only app-owned key families; never delete a whole shared Redis database.
      await this.deleteRedisPatterns([...CACHE_CLEAR_PATTERNS])
    } else if (this.cacheType === 'file') {
      this.saveFileCache({});
    }
  }

  /**
   * Remove only registered application key families from the current namespace.
   */
  private async deleteRedisPatterns(patterns: string[]): Promise<void> {
    await appRedis.deleteByPatterns(patterns)
  }
}

export const cacheHelper = new CacheHelper();
