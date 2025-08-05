import { v4 as uuidv4 } from 'uuid';
import { Model, RateLimit, TimeWindow } from '../types';
import { getDatabase } from '../database';

export class ModelModel {
  private db = getDatabase();

  async create(data: Omit<Model, 'id' | 'createdAt' | 'updatedAt' | 'rateLimits'>): Promise<Model> {
    const id = uuidv4();
    const now = new Date();
    
    const stmt = this.db.prepare(`
      INSERT INTO models (id, name, provider_id, context_size, is_active, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      data.name,
      data.providerId,
      data.contextSize,
      data.isActive ? 1 : 0,
      now.toISOString(),
      now.toISOString()
    );

    return {
      id,
      name: data.name,
      providerId: data.providerId,
      contextSize: data.contextSize,
      rateLimits: [],
      isActive: data.isActive,
      createdAt: now,
      updatedAt: now
    };
  }

  async findById(id: string): Promise<Model | null> {
    const stmt = this.db.prepare(`
      SELECT * FROM models WHERE id = ?
    `);

    const row = stmt.get(id) as any;
    if (!row) return null;

    const model = this.mapRowToModel(row);
    model.rateLimits = await this.getRateLimits(id);
    return model;
  }

  async findByName(name: string, providerId?: string): Promise<Model | null> {
    const sql = providerId
      ? 'SELECT * FROM models WHERE name = ? AND provider_id = ?'
      : 'SELECT * FROM models WHERE name = ?';

    const stmt = this.db.prepare(sql);
    const row = providerId ? stmt.get(name, providerId) : stmt.get(name) as any;
    
    if (!row) return null;

    const model = this.mapRowToModel(row);
    model.rateLimits = await this.getRateLimits(model.id);
    return model;
  }

  async findByProvider(providerId: string, activeOnly: boolean = false): Promise<Model[]> {
    const sql = activeOnly
      ? 'SELECT * FROM models WHERE provider_id = ? AND is_active = 1 ORDER BY created_at DESC'
      : 'SELECT * FROM models WHERE provider_id = ? ORDER BY created_at DESC';

    const stmt = this.db.prepare(sql);
    const rows = stmt.all(providerId) as any[];

    const models = await Promise.all(
      rows.map(async row => {
        const model = this.mapRowToModel(row);
        model.rateLimits = await this.getRateLimits(model.id);
        return model;
      })
    );

    return models;
  }

  async findAll(activeOnly: boolean = false): Promise<Model[]> {
    const sql = activeOnly
      ? 'SELECT * FROM models WHERE is_active = 1 ORDER BY created_at DESC'
      : 'SELECT * FROM models ORDER BY created_at DESC';

    const stmt = this.db.prepare(sql);
    const rows = stmt.all() as any[];

    const models = await Promise.all(
      rows.map(async row => {
        const model = this.mapRowToModel(row);
        model.rateLimits = await this.getRateLimits(model.id);
        return model;
      })
    );

    return models;
  }

  async update(id: string, data: Partial<Omit<Model, 'id' | 'createdAt' | 'updatedAt' | 'rateLimits'>>): Promise<Model | null> {
    const current = await this.findById(id);
    if (!current) return null;

    const updateFields: string[] = [];
    const updateValues: any[] = [];

    if (data.name !== undefined) {
      updateFields.push('name = ?');
      updateValues.push(data.name);
    }

    if (data.providerId !== undefined) {
      updateFields.push('provider_id = ?');
      updateValues.push(data.providerId);
    }

    if (data.contextSize !== undefined) {
      updateFields.push('context_size = ?');
      updateValues.push(data.contextSize);
    }

    if (data.isActive !== undefined) {
      updateFields.push('is_active = ?');
      updateValues.push(data.isActive ? 1 : 0);
    }

    if (updateFields.length === 0) return current;

    updateFields.push('updated_at = ?');
    updateValues.push(new Date().toISOString());
    updateValues.push(id);

    const sql = `UPDATE models SET ${updateFields.join(', ')} WHERE id = ?`;
    const stmt = this.db.prepare(sql);
    stmt.run(...updateValues);

    return this.findById(id);
  }

  async delete(id: string): Promise<boolean> {
    const stmt = this.db.prepare('DELETE FROM models WHERE id = ?');
    const result = stmt.run(id);
    return result.changes > 0;
  }

  async createRateLimit(modelId: string, data: Omit<RateLimit, 'id' | 'modelId' | 'createdAt' | 'updatedAt'>): Promise<RateLimit> {
    const id = uuidv4();
    const now = new Date();

    const stmt = this.db.prepare(`
      INSERT INTO rate_limits (id, model_id, time_window, request_limit, token_limit, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      modelId,
      data.timeWindow,
      data.requestLimit || null,
      data.tokenLimit || null,
      now.toISOString(),
      now.toISOString()
    );

    return {
      id,
      modelId,
      timeWindow: data.timeWindow,
      requestLimit: data.requestLimit,
      tokenLimit: data.tokenLimit,
      createdAt: now,
      updatedAt: now
    };
  }

  async updateRateLimit(id: string, data: Partial<Omit<RateLimit, 'id' | 'modelId' | 'createdAt' | 'updatedAt'>>): Promise<RateLimit | null> {
    const current = await this.findRateLimitById(id);
    if (!current) return null;

    const updateFields: string[] = [];
    const updateValues: any[] = [];

    if (data.timeWindow !== undefined) {
      updateFields.push('time_window = ?');
      updateValues.push(data.timeWindow);
    }

    if (data.requestLimit !== undefined) {
      updateFields.push('request_limit = ?');
      updateValues.push(data.requestLimit || null);
    }

    if (data.tokenLimit !== undefined) {
      updateFields.push('token_limit = ?');
      updateValues.push(data.tokenLimit || null);
    }

    if (updateFields.length === 0) return current;

    updateFields.push('updated_at = ?');
    updateValues.push(new Date().toISOString());
    updateValues.push(id);

    const sql = `UPDATE rate_limits SET ${updateFields.join(', ')} WHERE id = ?`;
    const stmt = this.db.prepare(sql);
    stmt.run(...updateValues);

    return this.findRateLimitById(id);
  }

  async deleteRateLimit(id: string): Promise<boolean> {
    const stmt = this.db.prepare('DELETE FROM rate_limits WHERE id = ?');
    const result = stmt.run(id);
    return result.changes > 0;
  }

  private async getRateLimits(modelId: string): Promise<RateLimit[]> {
    const stmt = this.db.prepare('SELECT * FROM rate_limits WHERE model_id = ? ORDER BY time_window');
    const rows = stmt.all(modelId) as any[];
    return rows.map(row => this.mapRowToRateLimit(row));
  }

  private async findRateLimitById(id: string): Promise<RateLimit | null> {
    const stmt = this.db.prepare('SELECT * FROM rate_limits WHERE id = ?');
    const row = stmt.get(id) as any;
    if (!row) return null;
    return this.mapRowToRateLimit(row);
  }

  private mapRowToModel(row: any): Model {
    return {
      id: row.id,
      name: row.name,
      providerId: row.provider_id,
      contextSize: row.context_size,
      rateLimits: [],
      isActive: row.is_active === 1,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at)
    };
  }

  private mapRowToRateLimit(row: any): RateLimit {
    return {
      id: row.id,
      modelId: row.model_id,
      timeWindow: row.time_window as TimeWindow,
      requestLimit: row.request_limit,
      tokenLimit: row.token_limit,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at)
    };
  }
}