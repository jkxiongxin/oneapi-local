import { v4 as uuidv4 } from 'uuid';
import { APIKey } from '../types';
import { getDatabase } from '../database';
import { createHash } from 'crypto';

export class APIKeyModel {
  private db = getDatabase();

  async create(data: Omit<APIKey, 'id' | 'keyHash' | 'createdAt' | 'updatedAt'> & { key: string }): Promise<APIKey> {
    const id = uuidv4();
    const now = new Date();
    const keyHash = this.hashKey(data.key);
    
    const stmt = this.db.prepare(`
      INSERT INTO api_keys (id, name, key_hash, provider_id, is_active, last_used, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      data.name,
      keyHash,
      data.providerId,
      data.isActive ? 1 : 0,
      data.lastUsed?.toISOString() || null,
      now.toISOString(),
      now.toISOString()
    );

    return {
      id,
      name: data.name,
      keyHash,
      providerId: data.providerId,
      isActive: data.isActive,
      lastUsed: data.lastUsed,
      createdAt: now,
      updatedAt: now
    };
  }

  async findById(id: string): Promise<APIKey | null> {
    const stmt = this.db.prepare(`
      SELECT * FROM api_keys WHERE id = ?
    `);

    const row = stmt.get(id) as any;
    if (!row) return null;

    return this.mapRowToAPIKey(row);
  }

  async findByName(name: string, providerId?: string): Promise<APIKey | null> {
    const sql = providerId
      ? 'SELECT * FROM api_keys WHERE name = ? AND provider_id = ?'
      : 'SELECT * FROM api_keys WHERE name = ?';

    const stmt = this.db.prepare(sql);
    const row = providerId ? stmt.get(name, providerId) : stmt.get(name) as any;
    
    if (!row) return null;

    return this.mapRowToAPIKey(row);
  }

  async findByProvider(providerId: string, activeOnly: boolean = false): Promise<APIKey[]> {
    const sql = activeOnly
      ? 'SELECT * FROM api_keys WHERE provider_id = ? AND is_active = 1 ORDER BY created_at DESC'
      : 'SELECT * FROM api_keys WHERE provider_id = ? ORDER BY created_at DESC';

    const stmt = this.db.prepare(sql);
    const rows = stmt.all(providerId) as any[];

    return rows.map(row => this.mapRowToAPIKey(row));
  }

  async findAll(activeOnly: boolean = false): Promise<APIKey[]> {
    const sql = activeOnly
      ? 'SELECT * FROM api_keys WHERE is_active = 1 ORDER BY created_at DESC'
      : 'SELECT * FROM api_keys ORDER BY created_at DESC';

    const stmt = this.db.prepare(sql);
    const rows = stmt.all() as any[];

    return rows.map(row => this.mapRowToAPIKey(row));
  }

  async update(id: string, data: Partial<Omit<APIKey, 'id' | 'keyHash' | 'createdAt' | 'updatedAt'> & { key?: string }>): Promise<APIKey | null> {
    const current = await this.findById(id);
    if (!current) return null;

    const updateFields: string[] = [];
    const updateValues: any[] = [];

    if (data.name !== undefined) {
      updateFields.push('name = ?');
      updateValues.push(data.name);
    }

    if (data.key !== undefined) {
      updateFields.push('key_hash = ?');
      updateValues.push(this.hashKey(data.key));
    }

    if (data.providerId !== undefined) {
      updateFields.push('provider_id = ?');
      updateValues.push(data.providerId);
    }

    if (data.isActive !== undefined) {
      updateFields.push('is_active = ?');
      updateValues.push(data.isActive ? 1 : 0);
    }

    if (data.lastUsed !== undefined) {
      updateFields.push('last_used = ?');
      updateValues.push(data.lastUsed?.toISOString() || null);
    }

    if (updateFields.length === 0) return current;

    updateFields.push('updated_at = ?');
    updateValues.push(new Date().toISOString());
    updateValues.push(id);

    const sql = `UPDATE api_keys SET ${updateFields.join(', ')} WHERE id = ?`;
    const stmt = this.db.prepare(sql);
    stmt.run(...updateValues);

    return this.findById(id);
  }

  async updateLastUsed(id: string): Promise<boolean> {
    const stmt = this.db.prepare(`
      UPDATE api_keys 
      SET last_used = ?, updated_at = ? 
      WHERE id = ?
    `);
    
    const now = new Date();
    const result = stmt.run(now.toISOString(), now.toISOString(), id);
    return result.changes > 0;
  }

  async delete(id: string): Promise<boolean> {
    const stmt = this.db.prepare('DELETE FROM api_keys WHERE id = ?');
    const result = stmt.run(id);
    return result.changes > 0;
  }

  async validateKey(keyHash: string): Promise<APIKey | null> {
    const stmt = this.db.prepare(`
      SELECT * FROM api_keys 
      WHERE key_hash = ? AND is_active = 1
    `);

    const row = stmt.get(keyHash) as any;
    if (!row) return null;

    return this.mapRowToAPIKey(row);
  }

  validateKeyString(key: string): string {
    return this.hashKey(key);
  }

  private hashKey(key: string): string {
    return createHash('sha256').update(key).digest('hex');
  }

  private mapRowToAPIKey(row: any): APIKey {
    return {
      id: row.id,
      name: row.name,
      keyHash: row.key_hash,
      providerId: row.provider_id,
      isActive: row.is_active === 1,
      lastUsed: row.last_used ? new Date(row.last_used) : undefined,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at)
    };
  }
}