import { v4 as uuidv4 } from 'uuid';
import { Provider, ProviderType } from '../types';
import { getDatabase } from '../database';

export class ProviderModel {
  private db = getDatabase();

  async create(data: Omit<Provider, 'id' | 'createdAt' | 'updatedAt'>): Promise<Provider> {
    const id = uuidv4();
    const now = new Date();
    
    const stmt = this.db.prepare(`
      INSERT INTO providers (id, name, type, base_url, is_active, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      data.name,
      data.type,
      data.baseUrl || null,
      data.isActive ? 1 : 0,
      now.toISOString(),
      now.toISOString()
    );

    return {
      id,
      name: data.name,
      type: data.type,
      baseUrl: data.baseUrl,
      isActive: data.isActive,
      createdAt: now,
      updatedAt: now
    };
  }

  async findById(id: string): Promise<Provider | null> {
    const stmt = this.db.prepare(`
      SELECT * FROM providers WHERE id = ?
    `);

    const row = stmt.get(id) as any;
    if (!row) return null;

    return this.mapRowToProvider(row);
  }

  async findByName(name: string): Promise<Provider | null> {
    const stmt = this.db.prepare(`
      SELECT * FROM providers WHERE name = ?
    `);

    const row = stmt.get(name) as any;
    if (!row) return null;

    return this.mapRowToProvider(row);
  }

  async findAll(activeOnly: boolean = false): Promise<Provider[]> {
    const sql = activeOnly
      ? 'SELECT * FROM providers WHERE is_active = 1 ORDER BY created_at DESC'
      : 'SELECT * FROM providers ORDER BY created_at DESC';

    const stmt = this.db.prepare(sql);
    const rows = stmt.all() as any[];

    return rows.map(row => this.mapRowToProvider(row));
  }

  async findByType(type: ProviderType, activeOnly: boolean = false): Promise<Provider[]> {
    const sql = activeOnly
      ? 'SELECT * FROM providers WHERE type = ? AND is_active = 1 ORDER BY created_at DESC'
      : 'SELECT * FROM providers WHERE type = ? ORDER BY created_at DESC';

    const stmt = this.db.prepare(sql);
    const rows = stmt.all(type) as any[];

    return rows.map(row => this.mapRowToProvider(row));
  }

  async update(id: string, data: Partial<Omit<Provider, 'id' | 'createdAt' | 'updatedAt'>>): Promise<Provider | null> {
    const current = await this.findById(id);
    if (!current) return null;

    const updateFields: string[] = [];
    const updateValues: any[] = [];

    if (data.name !== undefined) {
      updateFields.push('name = ?');
      updateValues.push(data.name);
    }

    if (data.type !== undefined) {
      updateFields.push('type = ?');
      updateValues.push(data.type);
    }

    if (data.baseUrl !== undefined) {
      updateFields.push('base_url = ?');
      updateValues.push(data.baseUrl || null);
    }

    if (data.isActive !== undefined) {
      updateFields.push('is_active = ?');
      updateValues.push(data.isActive ? 1 : 0);
    }

    if (updateFields.length === 0) return current;

    updateFields.push('updated_at = ?');
    updateValues.push(new Date().toISOString());
    updateValues.push(id);

    const sql = `UPDATE providers SET ${updateFields.join(', ')} WHERE id = ?`;
    const stmt = this.db.prepare(sql);
    stmt.run(...updateValues);

    return this.findById(id);
  }

  async delete(id: string): Promise<boolean> {
    const stmt = this.db.prepare('DELETE FROM providers WHERE id = ?');
    const result = stmt.run(id);
    return result.changes > 0;
  }

  private mapRowToProvider(row: any): Provider {
    return {
      id: row.id,
      name: row.name,
      type: row.type as ProviderType,
      baseUrl: row.base_url,
      isActive: row.is_active === 1,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at)
    };
  }
}